import { userRoute } from "@/lib/api/user-route";
import { validateProfileFields } from "@/lib/profile/profile-fields";

export const PATCH = userRoute(async ({ req, supabase, user }) => {
  const checked = validateProfileFields(await req.json());
  if (!checked.ok) return { ok: false, status: 400, error: checked.error };

  const { error } = await supabase
    .from("profiles")
    .update(checked.fields)
    .eq("id", user.id)
    // Fails when no row was changed.
    .select("id")
    .single();
  if (error) {
    console.error("Saving the profile failed", error);
    return { ok: false, status: 500, error: "Something went wrong" };
  }
  return { ok: true, body: { message: "success" } };
});
