import { userRoute } from "@/lib/api/user-route";
import { reportUser } from "@/lib/chats/chats";

export const POST = userRoute(async ({ req, supabase }) => {
  const { user_id, reason, details } = await req.json();
  const result = await reportUser(supabase, {
    userId: user_id,
    reason,
    details,
  });
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});
