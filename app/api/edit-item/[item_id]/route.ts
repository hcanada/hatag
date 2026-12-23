import { userRoute } from "@/lib/api/user-route";
import { saveItemImages } from "@/lib/items/item-images";
import { loadEditableItem } from "@/lib/items/load-editable-item";

export const PATCH = userRoute<{ item_id: string }>(
  async ({ req, params, supabase, user }) => {
    const loaded = await loadEditableItem(supabase, user.id, params.item_id);
    if (!loaded.ok) return loaded;
    const { item } = loaded;

    const formData = await req.formData();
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
      { userId: user.id, files, current: item.images, kept },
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
          .eq("id", item.id)
          .eq("status", "available")
          // Fails if the Item was reserved or deleted since it was loaded.
          .select("id")
          .single(),
    );
    return result.ok ? { ok: true, body: { message: "success" } } : result;
  },
);
