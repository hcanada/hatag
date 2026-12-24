import { userRoute } from "@/lib/api/user-route";
import { setSaved } from "@/lib/items/saved-items";

/** POST saves an Item for later, and DELETE removes it from the list. */
const change = (saved: boolean) =>
  userRoute(async ({ req, supabase, user }) => {
    const { item_id } = await req.json();
    const result = await setSaved(supabase, user.id, item_id, saved);
    return result.ok ? { ok: true, body: { saved } } : result;
  });

export const POST = change(true);
export const DELETE = change(false);
