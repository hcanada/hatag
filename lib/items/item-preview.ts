import type { Item } from "@/components/types/item";

const MAX_DESCRIPTION = 160;

type PreviewedItem = Pick<
  Item,
  "title" | "description" | "status" | "barangay" | "city"
>;

/** The text on the card that other apps show for a link to an Item. */
export function itemPreview(item: PreviewedItem) {
  const title = {
    available: `${item.title}, free in ${item.barangay}, ${item.city}`,
    reserved: `${item.title} (reserved)`,
    claimed: `${item.title} (already claimed)`,
  }[item.status];

  // By character, so that an emoji is never cut in half.
  const text = [...(item.description ?? "").replace(/\s+/g, " ").trim()];
  const description =
    text.length > MAX_DESCRIPTION
      ? `${text.slice(0, MAX_DESCRIPTION - 1).join("").trimEnd()}…`
      : text.join("");
  return { title, description };
}
