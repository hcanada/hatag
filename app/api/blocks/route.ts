import { userRoute } from "@/lib/api/user-route";
import { setBlocked } from "@/lib/chats/chats";

/** Blocks someone, or unblocks them with `blocked: false`. */
export const POST = userRoute(async ({ req, supabase, user }) => {
  const { user_id, blocked } = await req.json();
  const result = await setBlocked(supabase, user.id, user_id, blocked);
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});
