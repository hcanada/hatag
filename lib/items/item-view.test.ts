import type { ItemStatus } from "@/components/types/item";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { getItemView, loadItemView } from "./item-view";

const item = (status: ItemStatus, claimed_by: string | null = null) => ({
  id: 7,
  user_id: "owner",
  status,
  claimed_by,
});

describe("getItemView", () => {
  it.each([
    ["owner", item("available"), { pending: 2 }, { state: "owner-available", pendingClaims: 2 }],
    ["owner", item("reserved", "ana"), {}, { state: "owner-reserved" }],
    ["owner", item("claimed", "ana"), {}, { state: "owner-claimed" }],
    [null, item("available"), {}, { state: "anonymous" }],
    [null, item("reserved", "ana"), {}, { state: "reserved-for-other" }],
    [null, item("claimed", "ana"), {}, { state: "claimed-by-other" }],
    // Without a recorded Claimant, a visitor must not count as that Claimant.
    [null, item("reserved"), {}, { state: "reserved-for-other" }],
    ["ana", item("available"), {}, { state: "can-claim" }],
    ["ana", item("available"), { ownId: 5 }, { state: "claim-pending", claimId: 5 }],
    ["ana", item("reserved", "ana"), { ownId: 5 }, { state: "reserved-for-you", claimId: 5 }],
    ["ana", item("reserved", "ana"), {}, { state: "reserved-for-you", claimId: null }],
    ["ana", item("reserved", "ben"), {}, { state: "reserved-for-other" }],
    ["ana", item("claimed", "ana"), {}, { state: "received" }],
    ["ana", item("claimed", "ben"), {}, { state: "claimed-by-other" }],
  ])("for %s, an Item %o with Claims %o", (viewer, viewed, claims, view) => {
    expect(getItemView(viewed, viewer, claims)).toEqual(view);
  });
});

describe("loadItemView", () => {
  // Returns matching rows, like the database would without RLS.
  function fakeClaims(rows: Record<string, unknown>[]) {
    const query = (found: typeof rows) => ({
      eq: (key: string, value: unknown) =>
        query(found.filter((row) => row[key] === value)),
      maybeSingle: async () =>
        found.length > 1
          ? { data: null, error: "more than one row" }
          : { data: found[0] ?? null, error: null },
      then: (done: (result: object) => void) =>
        done({ count: found.length, error: null }),
    });
    const from = vi.fn(() => ({ select: () => query(rows) }));
    return { from, client: { from } as unknown as Pick<SupabaseClient, "from"> };
  }
  const claims = [
    { id: 1, item_id: 7, user_id: "ana", status: "pending" },
    { id: 2, item_id: 7, user_id: "ben", status: "pending" },
    { id: 3, item_id: 7, user_id: "cy", status: "rejected" },
    { id: 4, item_id: 7, user_id: "cy", status: "withdrawn" },
    { id: 5, item_id: 8, user_id: "cy", status: "pending" },
  ];

  it.each([
    ["owner", { state: "owner-available", pendingClaims: 2 }],
    ["ana", { state: "claim-pending", claimId: 1 }],
    ["cy", { state: "can-claim" }],
  ])("finds only the Claims %s may know about", async (viewer, view) => {
    const { client } = fakeClaims(claims);
    expect(await loadItemView(client, item("available"), viewer)).toEqual(view);
  });

  it("finds the Approved Claim, not an earlier one that ended", async () => {
    const { client } = fakeClaims([
      { id: 1, item_id: 7, user_id: "ana", status: "withdrawn" },
      { id: 2, item_id: 7, user_id: "ana", status: "approved" },
    ]);
    expect(await loadItemView(client, item("reserved", "ana"), "ana")).toEqual({
      state: "reserved-for-you",
      claimId: 2,
    });
  });

  it("does not look at Claims when nobody could have an open one", async () => {
    const { client, from } = fakeClaims(claims);
    await loadItemView(client, item("available"), null);
    await loadItemView(client, item("reserved", "ben"), "ana");
    await loadItemView(client, item("reserved", "ana"), "owner");
    await loadItemView(client, item("claimed", "ana"), "ana");
    expect(from).not.toHaveBeenCalled();
  });
});
