import { saveItemImages } from "@/lib/items/item-images";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Please log in" }, { status: 401 });
  }

  const formData = await req.formData();
  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const category = formData.get("category") as string;
  const city = formData.get("city") as string;
  const barangay = formData.get("barangay") as string;
  const files = formData.getAll("images").filter((f) => f instanceof File);

  const result = await saveItemImages(
    supabase,
    { userId: user.id, files },
    (images) =>
      supabase
        .from("items")
        .insert({
          user_id: user.id,
          title,
          description,
          category,
          city,
          barangay,
          images,
        })
        .select("id")
        .single(),
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json({ id: result.data?.id });
}
