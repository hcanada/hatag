import { userRoute } from "@/lib/api/user-route";
import { countUnreadChats, markChatRead, sendMessage } from "@/lib/chats/chats";

/** How many Chats have unread Messages, for the icon in the NavBar. */
export const GET = userRoute(({ supabase }) => countUnreadChats(supabase));

export const POST = userRoute(async ({ req, supabase }) => {
  const { to, body, item_id } = await req.json();
  const result = await sendMessage(supabase, { to, body, itemId: item_id });
  return result.ok ? { ok: true, body: result.message } : result;
});

/** Marks the Chat with someone as read, up to `newest_id`. */
export const PATCH = userRoute(async ({ req, supabase }) => {
  const { with: withId, newest_id } = await req.json();
  const result = await markChatRead(supabase, withId, newest_id);
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});
