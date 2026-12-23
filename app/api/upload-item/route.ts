import { userRoute } from "@/lib/api/user-route";
import { validateItemFields } from "@/lib/items/item-fields";
import { saveItemImages } from "@/lib/items/item-images";

export const POST = userRoute(async ({ req, supabase, user }) => {
  const formData = await req.formData();
  const checked = await validateItemFields(Object.fromEntries(formData));
  if (!checked.ok) return { ok: false, status: 400, error: checked.error };
  const files = formData.getAll("images").filter((f) => f instanceof File);

  const result = await saveItemImages(
    supabase,
    { userId: user.id, files },
    (images) =>
      supabase
        .from("items")
        .insert({
          user_id: user.id,
          ...checked.fields,
          images,
        })
        .select("id")
        .single(),
  );
  return result.ok ? { ok: true, body: { id: result.data?.id } } : result;
});
