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
    ["owner", item("available"), 2, { state: "owner-available", pendingClaims: 2 }],
    ["owner", item("reserved", "ana"), 0, { state: "owner-reserved" }],
    ["owner", item("claimed", "ana"), 0, { state: "owner-claimed" }],
    [null, item("available"), 0, { state: "anonymous" }],
    [null, item("reserved", "ana"), 0, { state: "reserved-for-other" }],
    [null, item("claimed", "ana"), 0, { state: "claimed-by-other" }],
    // Without a recorded Claimant, a visitor must not count as that Claimant.
    [null, item("reserved"), 0, { state: "reserved-for-other" }],
    ["ana", item("available"), 0, { state: "can-claim" }],
    ["ana", item("available"), 1, { state: "claim-pending" }],
    ["ana", item("reserved", "ana"), 0, { state: "reserved-for-you" }],
    ["ana", item("reserved", "ben"), 0, { state: "reserved-for-other" }],
    ["ana", item("claimed", "ana"), 0, { state: "received" }],
    ["ana", item("claimed", "ben"), 0, { state: "claimed-by-other" }],
  ])("for %s, an Item %o with %i Pending", (viewer, viewed, pending, view) => {
    expect(getItemView(viewed, viewer, pending)).toEqual(view);
  });
});

describe("loadItemView", () => {
  // Counts matching rows, like the database would without RLS.
  function fakeClaims(rows: Record<string, unknown>[]) {
    const query = (found: typeof rows) => ({
      eq: (key: string, value: unknown) =>
        query(found.filter((row) => row[key] === value)),
      then: (done: (result: object) => void) =>
        done({ count: found.length, error: null }),
    });
    const from = vi.fn(() => ({ select: () => query(rows) }));
    return { from, client: { from } as unknown as Pick<SupabaseClient, "from"> };
  }
  const claims = [
    { item_id: 7, user_id: "ana", status: "pending" },
    { item_id: 7, user_id: "ben", status: "pending" },
    { item_id: 7, user_id: "cy", status: "rejected" },
    { item_id: 8, user_id: "cy", status: "pending" },
  ];

  it.each([
    ["owner", { state: "owner-available", pendingClaims: 2 }],
    ["ana", { state: "claim-pending" }],
    ["cy", { state: "can-claim" }],
  ])("counts only what %s may know about", async (viewer, view) => {
    const { client } = fakeClaims(claims);
    expect(await loadItemView(client, item("available"), viewer)).toEqual(view);
  });

  it("does not look at Claims for a visitor or a Reserved Item", async () => {
    const { client, from } = fakeClaims(claims);
    await loadItemView(client, item("available"), null);
    await loadItemView(client, item("reserved", "ana"), "ana");
    expect(from).not.toHaveBeenCalled();
  });
});
