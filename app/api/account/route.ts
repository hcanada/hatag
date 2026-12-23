import { userRoute } from "@/lib/api/user-route";
import { deleteAccount } from "@/lib/auth/delete-account";

export const DELETE = userRoute(async ({ supabase, user }) => {
  const result = await deleteAccount(supabase, user.id);
  if (!result.ok) return result;
  return { ok: true, body: { message: "success" } };
});
