import type { Item } from "@/components/types/item";
import type { SupabaseClient } from "@supabase/supabase-js";

/** What an Item is to the person looking at it. */
export type ItemView =
  | { state: "owner-available"; pendingClaims: number }
  | { state: "owner-reserved" }
  | { state: "owner-claimed" }
  /** Available, but they have to log in to claim it. */
  | { state: "anonymous" }
  /** Includes Claimants who were Rejected or Cancelled earlier. */
  | { state: "can-claim" }
  | { state: "claim-pending" }
  | { state: "reserved-for-you" }
  | { state: "reserved-for-other" }
  | { state: "received" }
  | { state: "claimed-by-other" };

type ViewedItem = Pick<Item, "id" | "user_id" | "status" | "claimed_by">;

/**
 * @param pendingClaims for the Owner, all Pending Claims on the Item;
 *   for anyone else, only their own
 */
export function getItemView(
  item: ViewedItem,
  viewerId: string | null,
  pendingClaims: number,
): ItemView {
  if (item.user_id === viewerId) {
    return item.status === "available"
      ? { state: "owner-available", pendingClaims }
      : { state: `owner-${item.status}` };
  }

  const isForViewer = viewerId !== null && item.claimed_by === viewerId;
  switch (item.status) {
    case "reserved":
      return { state: isForViewer ? "reserved-for-you" : "reserved-for-other" };
    case "claimed":
      return { state: isForViewer ? "received" : "claimed-by-other" };
    case "available":
      if (viewerId === null) return { state: "anonymous" };
      return { state: pendingClaims > 0 ? "claim-pending" : "can-claim" };
  }
}

/** Counts the Pending Claims this viewer may know about, and works out the view. */
export async function loadItemView(
  supabase: Pick<SupabaseClient, "from">,
  item: ViewedItem,
  viewerId: string | null,
): Promise<ItemView> {
  // Only an Available Item can have Pending Claims.
  if (viewerId === null || item.status !== "available") {
    return getItemView(item, viewerId, 0);
  }

  let query = supabase
    .from("claims")
    .select("id", { count: "exact", head: true })
    .eq("item_id", item.id)
    .eq("status", "pending");
  // RLS hides other people's Claims too, but do not depend on it.
  if (item.user_id !== viewerId) query = query.eq("user_id", viewerId);

  const { count, error } = await query;
  if (error) console.error("Counting Pending Claims failed", error);
  return getItemView(item, viewerId, count ?? 0);
}
