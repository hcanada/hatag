import LoadError from "@/components/layout/load-error";
import { requireUser } from "@/lib/auth/get-user-server";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

/** Leads to the user's own page, which is the one others see too. */
export default async function MyProfile() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .single();
  if (error) {
    console.error("Loading the profile failed", error);
    return <LoadError />;
  }
  redirect(`/u/${encodeURIComponent(data.username)}`);
}
