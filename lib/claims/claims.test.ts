import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  approveClaim,
  cancelReservation,
  deleteItem,
  markItemClaimed,
  rejectClaim,
  sendClaim,
  withdrawClaim,
} from "./claims";

function fakeSupabase(code?: string) {
  const rpc = vi.fn(async () => ({
    error: code ? { code, message: "internal detail" } : null,
  }));
  return { rpc, client: { rpc } as unknown as Pick<SupabaseClient, "rpc"> };
}

afterEach(() => vi.restoreAllMocks());

describe("status changes", () => {
  it.each([
    [sendClaim, "send_claim", { p_item_id: 7 }],
    [approveClaim, "approve_claim", { p_claim_id: 7 }],
    [rejectClaim, "reject_claim", { p_claim_id: 7 }],
    [markItemClaimed, "mark_item_claimed", { p_claim_id: 7 }],
    [cancelReservation, "cancel_reservation", { p_claim_id: 7 }],
    [withdrawClaim, "withdraw_claim", { p_claim_id: 7 }],
    [deleteItem, "delete_item", { p_item_id: 7 }],
  ])("%o calls %s", async (change, fn, args) => {
    const { rpc, client } = fakeSupabase();
    expect(await change(client, 7)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledExactlyOnceWith(fn, args);
  });

  it.each([undefined, null, "7", 0, -1, 1.5, NaN, {}])(
    "refuses the ID %o without calling the database",
    async (id) => {
      const { rpc, client } = fakeSupabase();
      expect(await approveClaim(client, id)).toMatchObject({ status: 400 });
      expect(rpc).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["HG401", 401],
    ["HG403", 403],
    ["HG404", 404],
    ["HG409", 409],
    ["HG410", 409],
  ])("maps %s to %i", async (code, status) => {
    const { client } = fakeSupabase(code);
    expect(await approveClaim(client, 7)).toMatchObject({ ok: false, status });
  });

  it("explains why a Claim could not be sent", async () => {
    expect(await sendClaim(fakeSupabase("HG403").client, 7)).toMatchObject({
      error: "You cannot claim your own item",
    });
    expect(await sendClaim(fakeSupabase("HG409").client, 7)).toMatchObject({
      error: "This item is no longer available",
    });
    expect(await sendClaim(fakeSupabase("HG423").client, 7)).toMatchObject({
      status: 403,
      error: "You can't claim this item",
    });
    expect(await sendClaim(fakeSupabase("HG429").client, 7)).toMatchObject({
      status: 429,
    });
  });

  it("logs an unexpected error without showing its detail to the user", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await deleteItem(fakeSupabase("XX000").client, 7)).toEqual({
      ok: false,
      status: 500,
      error: "Something went wrong",
    });
    expect(log).toHaveBeenCalledOnce();
  });
});
