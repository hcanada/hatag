import { userRoute } from "@/lib/api/user-route";
import { validateItemFields } from "@/lib/items/item-fields";
import { saveItemImages } from "@/lib/items/item-images";
import { loadEditableItem } from "@/lib/items/load-editable-item";

export const PATCH = userRoute<{ item_id: string }>(
  async ({ req, params, supabase, user }) => {
    const loaded = await loadEditableItem(supabase, user.id, params.item_id);
    if (!loaded.ok) return loaded;
    const { item } = loaded;

    const formData = await req.formData();
    const checked = await validateItemFields(Object.fromEntries(formData));
    if (!checked.ok) return { ok: false, status: 400, error: checked.error };
    const files = formData.getAll("images").filter((f) => f instanceof File);
    const kept = formData
      .getAll("existingImages")
      .filter((url) => typeof url === "string");

    const result = await saveItemImages(
      supabase,
      { userId: user.id, files, current: item.images, kept },
      (images) =>
        supabase
          .from("items")
          .update({
            ...checked.fields,
            images,
            updated_at: new Date(),
          })
          .eq("id", item.id)
          .eq("status", "available")
          // Fails if the Item was reserved or deleted since it was loaded.
          .select("id")
          .single(),
    );
    return result.ok ? { ok: true, body: { message: "success" } } : result;
  },
);
