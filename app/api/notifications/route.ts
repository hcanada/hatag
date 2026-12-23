import { userRoute } from "@/lib/api/user-route";
import {
  loadNotifications,
  markNotificationsRead,
} from "@/lib/notifications/notifications";

export const GET = userRoute(({ supabase, user }) =>
  loadNotifications(supabase, user.id),
);

/** Marks everything up to `newest_id` as read. */
export const PATCH = userRoute(async ({ req, supabase, user }) => {
  const { newest_id } = await req.json();
  const result = await markNotificationsRead(supabase, user.id, newest_id);
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});
