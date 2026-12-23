import { saveItemImages } from "@/lib/items/item-images";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ item_id: string }> },
) {
  // Handle PATCH request

  const { item_id } = await params;

  const itemId = parseInt(item_id);
  if (isNaN(itemId) || itemId <= 0) {
    return NextResponse.json({ error: "Invalid item ID" }, { status: 400 });
  }

  const formData = await req.formData();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: item, error: fetchError } = await supabase
    .from("items")
    .select("user_id, images")
    .eq("id", itemId)
    .single();

  if (fetchError || !item) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  if (item.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const category = formData.get("category") as string;
  const city = formData.get("city") as string;
  const barangay = formData.get("barangay") as string;
  const files = formData.getAll("images").filter((f) => f instanceof File);
  const kept = formData
    .getAll("existingImages")
    .filter((url) => typeof url === "string");

  const result = await saveItemImages(
    supabase,
    { userId: user.id, files, current: item.images ?? [], kept },
    (images) =>
      supabase
        .from("items")
        .update({
          title,
          description,
          category,
          city,
          barangay,
          images,
          updated_at: new Date(),
        })
        .eq("id", itemId),
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ message: "success" }, { status: 200 });
}
