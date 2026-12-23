import { parseId, userRoute } from "@/lib/api/user-route";
import { deleteItem } from "@/lib/claims/claims";
import { removeItemImages } from "@/lib/items/item-images";

export const POST = userRoute<{ item_id: string }>(
  async ({ params, supabase }) => {
    const itemId = parseId(params.item_id);
    const result = await deleteItem(supabase, itemId);
    if (!result.ok) return result;

    const { data: item } = await supabase
      .from("items")
      .select("images")
      .eq("id", itemId)
      .single();
    await removeItemImages(supabase, item?.images ?? []);

    return { ok: true, body: { message: "success" } };
  },
);
