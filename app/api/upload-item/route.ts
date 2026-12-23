import { userRoute } from "@/lib/api/user-route";
import { saveItemImages } from "@/lib/items/item-images";

export const POST = userRoute(async ({ req, supabase, user }) => {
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
  return result.ok ? { ok: true, body: { id: result.data?.id } } : result;
});
