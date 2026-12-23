import { userRoute } from "@/lib/api/user-route";
import { sendClaim } from "@/lib/claims/claims";

export const POST = userRoute(async ({ req, supabase }) => {
  const { item_id } = await req.json();
  const result = await sendClaim(supabase, item_id);
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});
