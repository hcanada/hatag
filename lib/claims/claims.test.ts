import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  approveClaim,
  cancelReservation,
  countWaitingClaims,
  deleteItem,
  markItemClaimed,
  editNote,
  rejectClaim,
  saySalamat,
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

describe("countWaitingClaims", () => {
  function fakeCount(answer: object) {
    const filters: unknown[] = [];
    const query = {
      eq: (key: string, value: unknown) => {
        filters.push([key, value]);
        return query;
      },
      then: (done: (result: object) => void) => done(answer),
    };
    const from = () => ({ select: () => query });
    return { filters, client: { from } as never };
  }

  it("counts only Pending Claims on the user's own Items", async () => {
    const { client, filters } = fakeCount({ count: 3, error: null });
    expect(await countWaitingClaims(client, "ana")).toEqual({
      ok: true,
      body: { count: 3 },
    });
    // Without the second one, Claims the user sent would count too.
    expect(filters).toEqual([["status", "pending"], ["items.user_id", "ana"]]);
  });

  it("reports a failure instead of zero", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = fakeCount({ count: null, error: { message: "down" } });
    expect(await countWaitingClaims(client, "ana")).toMatchObject({ status: 500 });
  });
});

describe("status changes", () => {
  it.each([
    [sendClaim, "send_claim", { p_item_id: 7, p_note: null }],
    [approveClaim, "approve_claim", { p_claim_id: 7 }],
    [rejectClaim, "reject_claim", { p_claim_id: 7 }],
    [markItemClaimed, "mark_item_claimed", { p_claim_id: 7 }],
    [cancelReservation, "cancel_reservation", { p_claim_id: 7 }],
    [withdrawClaim, "withdraw_claim", { p_claim_id: 7 }],
    [saySalamat, "say_salamat", { p_claim_id: 7 }],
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

describe("Notes", () => {
  it("go with a new Claim", async () => {
    const { rpc, client } = fakeSupabase();
    await sendClaim(client, 7, "Saturday");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("send_claim", {
      p_item_id: 7,
      p_note: "Saturday",
    });
  });

  it("can be changed", async () => {
    const { rpc, client } = fakeSupabase();
    expect(await editNote(client, 7, "Sunday")).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("edit_claim_note", {
      p_claim_id: 7,
      p_note: "Sunday",
    });
  });

  it.each([
    ["HG400", 400, "A note can have up to 300 characters"],
    ["HG409", 409, "The owner has already decided, so the note can't change anymore"],
    // They are not told about the Block.
    ["HG423", 403, "You can't change this note"],
  ])("explains %s", async (code, status, error) => {
    const { client } = fakeSupabase(code);
    expect(await editNote(client, 7, "x")).toEqual({ ok: false, status, error });
  });
});
