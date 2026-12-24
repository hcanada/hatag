import type { ClaimStatus, Item, ItemStatus } from "@/components/types/item";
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
  | { state: "claim-pending"; claimId: number; note: string | null }
  | { state: "reserved-for-you"; claimId: number }
  | { state: "reserved-for-other" }
  | { state: "received"; claimId: number; saidSalamat: boolean }
  | { state: "claimed-by-other" };

type ViewedItem = Pick<Item, "id" | "user_id" | "status">;

type KnownClaims = {
  /** All Pending Claims on the Item. Only its Owner needs this. */
  pending?: number;
  /**
   * The viewer's own Claim that goes with the Item's status, as in OWN_CLAIM.
   * They have one at most. Without it, the Item is not for them.
   */
  own?: OwnClaim | null;
};

type OwnClaim = {
  id: number;
  note: string | null;
  /** Only for an Item they received. */
  saidSalamat?: boolean;
};

/** The status of the Claim that is still in play for an Item's status. */
const OWN_CLAIM: Record<ItemStatus, ClaimStatus> = {
  available: "pending",
  reserved: "approved",
  claimed: "completed",
};

export function getItemView(
  item: ViewedItem,
  viewerId: string | null,
  { pending = 0, own = null }: KnownClaims = {},
): ItemView {
  if (item.user_id === viewerId) {
    return item.status === "available"
      ? { state: "owner-available", pendingClaims: pending }
      : { state: `owner-${item.status}` };
  }

  switch (item.status) {
    case "reserved":
      return own === null
        ? { state: "reserved-for-other" }
        : { state: "reserved-for-you", claimId: own.id };
    case "claimed":
      return own === null
        ? { state: "claimed-by-other" }
        : {
            state: "received",
            claimId: own.id,
            saidSalamat: own.saidSalamat ?? false,
          };
    case "available":
      if (viewerId === null) return { state: "anonymous" };
      return own === null
        ? { state: "can-claim" }
        : { state: "claim-pending", claimId: own.id, note: own.note };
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

  if (viewerId === null) return getItemView(item, viewerId);

  const { data, error } = await supabase
    .from("claims")
    .select("id,note")
    .eq("item_id", item.id)
    // RLS hides other people's Claims too, but do not depend on it.
    .eq("user_id", viewerId)
    .eq("status", OWN_CLAIM[item.status])
    .maybeSingle();
  if (error) console.error("Loading the viewer's Claim failed", error);
  if (!data || item.status !== "claimed") {
    return getItemView(item, viewerId, { own: data });
  }

  const salamat = await supabase
    .from("salamats")
    .select("id")
    .eq("item_id", item.id)
    .eq("giver_id", viewerId)
    .maybeSingle();
  if (salamat.error) console.error("Loading the Salamat failed", salamat.error);
  return getItemView(item, viewerId, {
    own: { ...data, saidSalamat: salamat.data !== null },
  });
}
