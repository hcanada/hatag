import { userRoute } from "@/lib/api/user-route";
import { sendReport } from "@/lib/reports/reports";

/** Reports a person with `user_id`, or an Item with `item_id`. */
export const POST = userRoute(async ({ req, supabase }) => {
  const result = await sendReport(supabase, await req.json());
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});
