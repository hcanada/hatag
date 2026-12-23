import type { Metadata } from "next";
import LoadError from "@/components/layout/load-error";
import EditProfileForm from "@/components/profile/edit-profile";
import { requireUser } from "@/lib/auth/get-user-server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit profile" };

export default async function EditProfile() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("username,first_name,last_name,bio")
    .eq("id", user.id)
    .single();
  if (error) {
    console.error("Loading the profile failed", error);
    return <LoadError />;
  }
  return <EditProfileForm profile={data} />;
}
