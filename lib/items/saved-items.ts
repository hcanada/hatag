import type { Item } from "@/components/types/item";
import { isId } from "@/lib/api/ids";
import type { Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

// The Items a user saved for later. Only that user can see them: never show an
// Owner who saved an Item, or how many people did.

type Db = Pick<SupabaseClient, "from">;

/** Saves an Item, or removes it from the user's Saved items. */
export async function setSaved(
  supabase: Db,
  userId: string,
  itemId: unknown,
  saved: boolean,
): Promise<{ ok: true } | Failure> {
  if (!isId(itemId)) return { ok: false, status: 400, error: "Invalid ID" };

  const { error } = saved
    ? await supabase.from("saved_items").insert({ item_id: itemId })
    : await supabase
        .from("saved_items")
        .delete()
        .eq("user_id", userId)
        .eq("item_id", itemId);
  // Already saved, for example in another tab.
  if (!error || error.code === "23505") return { ok: true };
  if (error.code === "23503") {
    return { ok: false, status: 404, error: "Item not found" };
  }
  console.error("Changing a Saved item failed", error);
  return { ok: false, status: 500, error: "Something went wrong" };
}

/** Which of these Items the user saved. After a failure, none. */
export async function loadSavedIds(
  supabase: Db,
  userId: string,
  itemIds: number[],
): Promise<Set<number>> {
  if (itemIds.length === 0) return new Set();
  const { data, error } = await supabase
    .from("saved_items")
    .select("item_id")
    .eq("user_id", userId)
    .in("item_id", itemIds);
  // The Items matter more than the hearts on them.
  if (error) console.error("Loading the Saved items failed", error);
  return new Set(data?.map(({ item_id }) => item_id));
}

/** The user's Saved items, the last one saved first. Null after a failure. */
export async function loadSavedItems(
  supabase: Db,
  userId: string,
): Promise<Item[] | null> {
  const { data, error } = await supabase
    .from("saved_items")
    .select("items!inner(*,profiles(*))")
    .eq("user_id", userId)
    .is("items.deleted_at", null)
    .order("created_at", { ascending: false })
    .overrideTypes<{ items: Item }[], { merge: false }>();
  if (error) {
    console.error("Loading the Saved items failed", error);
    return null;
  }
  return data.map(({ items }) => items);
}
