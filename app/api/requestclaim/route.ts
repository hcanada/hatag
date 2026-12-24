import { userRoute } from "@/lib/api/user-route";
import {
  approveClaim,
  cancelReservation,
  markItemClaimed,
  rejectClaim,
  saySalamat,
  withdrawClaim,
} from "@/lib/claims/claims";

const actions = new Map([
  ["approved", approveClaim],
  ["rejected", rejectClaim],
  ["claimed", markItemClaimed],
  ["cancel", cancelReservation],
  // These two are for the Claimant; the others are for the Owner.
  ["withdraw", withdrawClaim],
  ["salamat", saySalamat],
]);

export const POST = userRoute(async ({ req, supabase }) => {
  const { id, action } = await req.json();
  const change = actions.get(action);
  if (!change) return { ok: false, status: 400, error: "Unknown action" };

  const result = await change(supabase, id);
  return result.ok
    ? { ok: true, body: { message: "success", action } }
    : result;
});
