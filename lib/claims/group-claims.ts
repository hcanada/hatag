/** Claims on one Item, for the Owner to compare. */
export type ItemClaims<C> = { itemId: number; claims: C[] };

/**
 * Puts the Claims on the same Item together. The Item with the newest Claim
 * comes first. Within an Item, whoever asked first does.
 */
export function groupClaims<C extends { item_id: number; created_at: string }>(
  claims: C[],
): ItemClaims<C>[] {
  const oldestFirst = claims.toSorted(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
  );
  const groups = new Map<number, C[]>();
  // From the newest, so that the Items get their order from it.
  for (const claim of oldestFirst.toReversed()) {
    groups.set(claim.item_id, [claim, ...(groups.get(claim.item_id) ?? [])]);
  }
  return [...groups].map(([itemId, claims]) => ({ itemId, claims }));
}
