import { deleteItem } from "@/lib/claims/claims";
import { removeItemImages } from "@/lib/items/item-images";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ item_id: string }> },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Please log in" }, { status: 401 });
  }

  const itemId = Number((await params).item_id);
  const result = await deleteItem(supabase, itemId);

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  const { data: item } = await supabase
    .from("items")
    .select("images")
    .eq("id", itemId)
    .single();
  await removeItemImages(supabase, item?.images ?? []);

  return NextResponse.json({ message: "success" });
}
