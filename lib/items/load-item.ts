import type { Item } from "@/components/types/item";
import { parseId, type Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

type LoadedItem = { ok: true; item: Item } | Failure;

/**
 * Loads an Item, with its Owner's profile, for anyone to see. A Deleted Item is
 * not found, even for its Owner.
 */
export async function loadItem(
  supabase: Pick<SupabaseClient, "from">,
  rawId: string,
): Promise<LoadedItem> {
  const id = parseId(rawId);
  if (id === null) return { ok: false, status: 400, error: "Invalid ID" };

  const { data, error } = await supabase
    .from("items")
    .select("*,profiles(*)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle<Item>();

  if (error) {
    console.error("Loading the Item failed", error);
    return { ok: false, status: 500, error: "Something went wrong" };
  }
  if (!data) return { ok: false, status: 404, error: "Item not found" };
  return { ok: true, item: data };
}

/**
 * Loads an Item for editing. Only its Owner may edit it, and only while it is
 * Available. The update policy on `items` enforces the same rule.
 */
export async function loadEditableItem(
  supabase: Pick<SupabaseClient, "from">,
  userId: string,
  rawId: string,
): Promise<LoadedItem> {
  const loaded = await loadItem(supabase, rawId);
  if (!loaded.ok) return loaded;

  if (loaded.item.user_id !== userId) {
    return {
      ok: false,
      status: 403,
      error: "You can only edit your own items",
    };
  }
  if (loaded.item.status !== "available") {
    return {
      ok: false,
      status: 409,
      error: "You can only edit an item while it is available",
    };
  }
  return loaded;
}
