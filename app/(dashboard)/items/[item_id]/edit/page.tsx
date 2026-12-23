import EditItemForm from "@/components/items/edit-item";
import { requireUser } from "@/lib/auth/get-user-server";
import { loadEditableItem } from "@/lib/items/load-item";
import { createClient } from "@/lib/supabase/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

export const metadata: Metadata = { title: "Edit item" };

export default async function EditItem({
  params,
}: {
  params: Promise<{ item_id: string }>;
}) {
  const { item_id } = await params;
  const user = await requireUser();
  const result = await loadEditableItem(
    await createClient(),
    user.id,
    item_id,
  );

  if (!result.ok) {
    if (result.status === 400 || result.status === 404) notFound();
    // Someone else's Item, or no longer Available: show it instead.
    redirect(`/items/${item_id}`);
  }
  return <EditItemForm item={result.item} />;
}
