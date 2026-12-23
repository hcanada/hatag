import type { Item } from "@/components/types/item";
import type { SupabaseClient } from "@supabase/supabase-js";

/** What an Item is to the person looking at it. */
export type ItemView =
  | { state: "owner-available"; pendingClaims: number }
  | { state: "owner-reserved" }
  | { state: "owner-claimed" }
  /** Available, but they have to log in to claim it. */
  | { state: "anonymous" }
  /** Includes people whose earlier Claims on it have ended. */
  | { state: "can-claim" }
  | { state: "claim-pending"; claimId: number }
  /** `claimId` is null when their Claim could not be loaded. */
  | { state: "reserved-for-you"; claimId: number | null }
  | { state: "reserved-for-other" }
  | { state: "received" }
  | { state: "claimed-by-other" };

type ViewedItem = Pick<Item, "id" | "user_id" | "status" | "claimed_by">;

type KnownClaims = {
  /** All Pending Claims on the Item. Only its Owner needs this. */
  pending?: number;
  /** The viewer's own Pending or Approved Claim. They have one at most. */
  ownId?: number | null;
};

export function getItemView(
  item: ViewedItem,
  viewerId: string | null,
  { pending = 0, ownId = null }: KnownClaims = {},
): ItemView {
  if (item.user_id === viewerId) {
    return item.status === "available"
      ? { state: "owner-available", pendingClaims: pending }
      : { state: `owner-${item.status}` };
  }

  const isForViewer = viewerId !== null && item.claimed_by === viewerId;
  switch (item.status) {
    case "reserved":
      return isForViewer
        ? { state: "reserved-for-you", claimId: ownId }
        : { state: "reserved-for-other" };
    case "claimed":
      return { state: isForViewer ? "received" : "claimed-by-other" };
    case "available":
      if (viewerId === null) return { state: "anonymous" };
      return ownId === null
        ? { state: "can-claim" }
        : { state: "claim-pending", claimId: ownId };
  }
}

/** Loads the Claims this viewer may know about, and works out the view. */
export async function loadItemView(
  supabase: Pick<SupabaseClient, "from">,
  item: ViewedItem,
  viewerId: string | null,
): Promise<ItemView> {
  if (item.user_id === viewerId) {
    // Only an Available Item can have Pending Claims.
    if (item.status !== "available") return getItemView(item, viewerId);

    const { count, error } = await supabase
      .from("claims")
      .select("id", { count: "exact", head: true })
      .eq("item_id", item.id)
      .eq("status", "pending");
    if (error) console.error("Counting Pending Claims failed", error);
    return getItemView(item, viewerId, { pending: count ?? 0 });
  }

  const mayHaveOpenClaim =
    viewerId !== null &&
    (item.status === "available" ||
      (item.status === "reserved" && item.claimed_by === viewerId));
  if (!mayHaveOpenClaim) return getItemView(item, viewerId);

  const { data, error } = await supabase
    .from("claims")
    .select("id")
    .eq("item_id", item.id)
    // RLS hides other people's Claims too, but do not depend on it.
    .eq("user_id", viewerId)
    .eq("status", item.status === "available" ? "pending" : "approved")
    .maybeSingle();
  if (error) console.error("Loading the viewer's Claim failed", error);
  return getItemView(item, viewerId, { ownId: data?.id ?? null });
}
