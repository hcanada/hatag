import type { ItemStatus } from "@/components/types/item";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { getItemView, loadItemView } from "./item-view";

const item = (status: ItemStatus) => ({
  id: 7,
  user_id: "owner",
  status,
});

describe("getItemView", () => {
  const own = { id: 5, note: "Saturday" };
  it.each([
    ["owner", item("available"), { pending: 2 }, { state: "owner-available", pendingClaims: 2 }],
    ["owner", item("reserved"), {}, { state: "owner-reserved" }],
    ["owner", item("claimed"), {}, { state: "owner-claimed" }],
    [null, item("available"), {}, { state: "anonymous" }],
    [null, item("reserved"), {}, { state: "reserved-for-other" }],
    [null, item("claimed"), {}, { state: "claimed-by-other" }],
    ["ana", item("available"), {}, { state: "can-claim" }],
    ["ana", item("available"), { own }, { state: "claim-pending", claimId: 5, note: "Saturday" }],
    ["ana", item("reserved"), { own }, { state: "reserved-for-you", claimId: 5 }],
    ["ana", item("reserved"), {}, { state: "reserved-for-other" }],
    ["ana", item("claimed"), { own }, { state: "received", claimId: 5, saidSalamat: false }],
    ["ana", item("claimed"), { own: { ...own, saidSalamat: true } }, { state: "received", claimId: 5, saidSalamat: true }],
    ["ana", item("claimed"), {}, { state: "claimed-by-other" }],
  ])("for %s, an Item %o with Claims %o", (viewer, viewed, claims, view) => {
    expect(getItemView(viewed, viewer, claims)).toEqual(view);
  });
});

describe("loadItemView", () => {
  // Returns matching rows, like the database would without RLS.
  type Row = Record<string, unknown>;
  function fakeClaims(rows: Row[], salamats: Row[] = []) {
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
    const from = vi.fn((table: string) => ({
      select: () => query(table === "claims" ? rows : salamats),
    }));
    return { from, client: { from } as unknown as Pick<SupabaseClient, "from"> };
  }
  const claims = [
    { id: 1, item_id: 7, user_id: "ana", status: "pending", note: "Saturday" },
    { id: 2, item_id: 7, user_id: "ben", status: "pending" },
    { id: 3, item_id: 7, user_id: "cy", status: "rejected" },
    { id: 4, item_id: 7, user_id: "cy", status: "withdrawn" },
    { id: 5, item_id: 8, user_id: "cy", status: "pending" },
  ];

  it.each([
    ["owner", { state: "owner-available", pendingClaims: 2 }],
    ["ana", { state: "claim-pending", claimId: 1, note: "Saturday" }],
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
    expect(await loadItemView(client, item("reserved"), "ana")).toEqual({
      state: "reserved-for-you",
      claimId: 2,
    });
  });

  it.each([
    ["ana", { state: "received", claimId: 1, saidSalamat: false }],
    ["ben", { state: "claimed-by-other" }],
  ])("knows from the Completed Claim whether %s has it", async (viewer, view) => {
    const { client } = fakeClaims([
      { id: 1, item_id: 7, user_id: "ana", status: "completed" },
      { id: 2, item_id: 7, user_id: "ben", status: "rejected" },
    ]);
    expect(await loadItemView(client, item("claimed"), viewer)).toEqual(view);
  });

  it.each([
    ["ana", true],
    ["ben", false],
  ])("knows whether they said salamat, when %s did", async (giver_id, said) => {
    const { client } = fakeClaims(
      [{ id: 1, item_id: 7, user_id: "ana", status: "completed" }],
      [{ id: 9, item_id: 7, giver_id }],
    );
    expect(await loadItemView(client, item("claimed"), "ana")).toEqual({
      state: "received",
      claimId: 1,
      saidSalamat: said,
    });
  });

  it("does not look at Claims for a visitor, or for the Owner once it is taken", async () => {
    const { client, from } = fakeClaims(claims);
    await loadItemView(client, item("available"), null);
    await loadItemView(client, item("reserved"), null);
    await loadItemView(client, item("reserved"), "owner");
    await loadItemView(client, item("claimed"), "owner");
    expect(from).not.toHaveBeenCalled();
  });
});
