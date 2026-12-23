import { userRoute } from "@/lib/api/user-route";
import { countWaitingClaims, sendClaim } from "@/lib/claims/claims";

/** How many Claims wait for the user's decision, for the menu in the NavBar. */
export const GET = userRoute(({ supabase, user }) =>
  countWaitingClaims(supabase, user.id),
);

export const POST = userRoute(async ({ req, supabase }) => {
  const { item_id } = await req.json();
  const result = await sendClaim(supabase, item_id);
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});
