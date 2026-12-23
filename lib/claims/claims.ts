import type { Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

// Every Item and Claim status change. The rules and permission checks live in
// the SQL functions (docs/adr/0001-status-changes-only-through-sql-functions.md);
// this module calls them and turns their error codes into HTTP responses.

export type ClaimResult = { ok: true } | Failure;

type Rpc = Pick<SupabaseClient, "rpc">;

const failures: Record<string, { status: number; error: string }> = {
  HG401: { status: 401, error: "Please log in" },
  HG403: { status: 403, error: "You are not allowed to do that" },
  HG404: { status: 404, error: "Item or claim not found" },
  HG409: {
    status: 409,
    error: "This item or claim has changed. Refresh the page and try again.",
  },
  HG410: {
    status: 409,
    error: "You already have a pending claim on this item. Please wait for the owner to decide.",
  },
};

async function call(
  supabase: Rpc,
  fn: string,
  param: "p_item_id" | "p_claim_id",
  id: unknown,
  messages: Record<string, string> = {},
): Promise<ClaimResult> {
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
    return { ok: false, status: 400, error: "Invalid ID" };
  }

  const { error } = await supabase.rpc(fn, { [param]: id });
  if (!error) return { ok: true };

  const failure = failures[error.code];
  if (!failure) {
    console.error(`${fn} failed`, error);
    return { ok: false, status: 500, error: "Something went wrong" };
  }
  return {
    ok: false,
    status: failure.status,
    error: messages[error.code] ?? failure.error,
  };
}

export const sendClaim = (supabase: Rpc, itemId: unknown) =>
  call(supabase, "send_claim", "p_item_id", itemId, {
    HG403: "You cannot claim your own item",
    HG409: "This item is no longer available",
  });

export const approveClaim = (supabase: Rpc, claimId: unknown) =>
  call(supabase, "approve_claim", "p_claim_id", claimId);

export const rejectClaim = (supabase: Rpc, claimId: unknown) =>
  call(supabase, "reject_claim", "p_claim_id", claimId);

export const markItemClaimed = (supabase: Rpc, claimId: unknown) =>
  call(supabase, "mark_item_claimed", "p_claim_id", claimId);

export const cancelReservation = (supabase: Rpc, claimId: unknown) =>
  call(supabase, "cancel_reservation", "p_claim_id", claimId);

export const withdrawClaim = (supabase: Rpc, claimId: unknown) =>
  call(supabase, "withdraw_claim", "p_claim_id", claimId);

export const deleteItem = (supabase: Rpc, itemId: unknown) =>
  call(supabase, "delete_item", "p_item_id", itemId);
