import { callFunction, type FailureMap } from "@/lib/api/call-function";
import type { Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

// Every Item and Claim status change. The rules and permission checks live in
// the SQL functions (docs/adr/0001-status-changes-only-through-sql-functions.md);
// this module calls them and turns their error codes into HTTP responses.

export type ClaimResult = { ok: true } | Failure;

type Rpc = Pick<SupabaseClient, "rpc">;

/** The most characters in a Note. The SQL functions check the same limit. */
export const MAX_NOTE = 300;

const failures: FailureMap = {
  HG400: { status: 400, error: `A note can have up to ${MAX_NOTE} characters` },
  HG401: { status: 401, error: "Please log in" },
  HG403: { status: 403, error: "You are not allowed to do that" },
  HG404: { status: 404, error: "Item or claim not found" },
  HG409: {
    status: 409,
    error: "This item or claim has changed. Refresh the page and try again.",
  },
  HG410: {
    status: 409,
    error:
      "You already have a pending claim on this item. Please wait for the owner to decide.",
  },
};

async function call(
  supabase: Rpc,
  fn: string,
  param: "p_item_id" | "p_claim_id",
  id: unknown,
  messages: FailureMap = {},
  args: { p_note?: string | null } = {},
): Promise<ClaimResult> {
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
    return { ok: false, status: 400, error: "Invalid ID" };
  }
  const result = await callFunction(
    supabase,
    fn,
    { [param]: id, ...args },
    { ...failures, ...messages },
  );
  return result.ok ? { ok: true } : result;
}

/** How many Pending Claims there are on the user's own Items. */
export async function countWaitingClaims(
  supabase: Pick<SupabaseClient, "from">,
  userId: string,
): Promise<{ ok: true; body: { count: number } } | Failure> {
  const { count, error } = await supabase
    .from("claims")
    .select("id,items!inner(user_id)", { count: "exact", head: true })
    .eq("status", "pending")
    // RLS also shows the user the Claims they sent themselves.
    .eq("items.user_id", userId);
  if (error) {
    console.error("Counting the waiting Claims failed", error);
    return { ok: false, status: 500, error: "Something went wrong" };
  }
  return { ok: true, body: { count: count ?? 0 } };
}

/** Sends a Claim. `note` says why or when; an empty one is no Note. */
export const sendClaim = (
  supabase: Rpc,
  itemId: unknown,
  note: string | null = null,
) =>
  call(
    supabase,
    "send_claim",
    "p_item_id",
    itemId,
    {
      HG403: { status: 403, error: "You cannot claim your own item" },
      HG409: { status: 409, error: "This item is no longer available" },
      // Blocked by the Owner. They are not told that.
      HG423: { status: 403, error: "You can't claim this item" },
      HG429: {
        status: 429,
        error: "You have claimed this item 3 times today. Try again tomorrow.",
      },
    },
    { p_note: note },
  );

/** Changes the Note of the user's own Pending Claim. An empty one removes it. */
export const editNote = (
  supabase: Rpc,
  claimId: unknown,
  note: string | null,
) =>
  call(
    supabase,
    "edit_claim_note",
    "p_claim_id",
    claimId,
    {
      HG409: {
        status: 409,
        error:
          "The owner has already decided, so the note can't change anymore",
      },
      // Blocked by the Owner. They are not told that.
      HG423: { status: 403, error: "You can't change this note" },
    },
    { p_note: note },
  );

/** Thanks the Owner of an Item that the user received. */
export const saySalamat = (supabase: Rpc, claimId: unknown) =>
  call(supabase, "say_salamat", "p_claim_id", claimId, {
    HG410: { status: 409, error: "You already said salamat for this item" },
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
