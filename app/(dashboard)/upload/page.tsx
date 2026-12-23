import UploadItemForm from "@/components/items/upload-item";
import { requireUser } from "@/lib/auth/get-user-server";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Post an item" };

export default async function Upload() {
  const user = await requireUser();
  return <UploadItemForm userId={user.id} />;
}
