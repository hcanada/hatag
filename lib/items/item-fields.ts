import { findLocation, type ItemLocation } from "@/lib/places/places";

// The rules for an Item's fields, for the forms and the route handlers.

/** Items store the code, so a label can change without a migration. */
export const CATEGORIES = [
  { code: "furniture", label: "Furniture" },
  { code: "appliances", label: "Appliances" },
  { code: "kitchen-home", label: "Kitchen & Home" },
  { code: "electronics", label: "Electronics & Gadgets" },
  { code: "clothing", label: "Clothing & Shoes" },
  { code: "baby-kids", label: "Baby & Kids" },
  { code: "books", label: "Books & School Supplies" },
  { code: "toys-games", label: "Toys & Games" },
  { code: "sports-hobbies", label: "Sports & Hobbies" },
  { code: "tools", label: "Tools & Building Materials" },
  { code: "garden-pets", label: "Garden & Pet Supplies" },
  { code: "other", label: "Other" },
] as const;

export function isCategory(code: unknown): boolean {
  return CATEGORIES.some((category) => category.code === code);
}

/** Falls back to the stored text for an Item saved without a known code. */
export function categoryLabel(code: string): string {
  return CATEGORIES.find((category) => category.code === code)?.label ?? code;
}

const TEXT_RULES = {
  title: { label: "Title", min: 3, max: 100, multiline: false },
  description: { label: "Description", min: 10, max: 1000, multiline: true },
};

/** What the forms collect. */
export type ItemInput = {
  title: string;
  description: string;
  category: string;
  city_code: string;
  barangay_code: string;
};
export type ItemInputErrors = Partial<ItemInput>;

/** What gets saved: the names of the place are looked up from its codes. */
export type ItemFields = Pick<ItemInput, "title" | "description" | "category"> &
  ItemLocation;

type Validated =
  | { ok: true; fields: ItemFields }
  | { ok: false; errors: ItemInputErrors; error: string };

/**
 * Tidies and checks what an Owner filled in for an Item. When something is
 * wrong, `errors` has a message for each bad field and `error` is the first.
 */
export async function validateItemFields(
  input: Record<string, unknown>,
): Promise<Validated> {
  const text = { title: "", description: "" };
  const errors: ItemInputErrors = {};

  for (const name of ["title", "description"] as const) {
    const { label, min, max, multiline } = TEXT_RULES[name];
    const raw = input[name];
    const trimmed = typeof raw === "string" ? raw.trim() : "";
    text[name] = multiline ? trimmed : trimmed.replace(/\s+/g, " ");

    if (!text[name]) {
      errors[name] = `${label} is required`;
    } else if (text[name].length < min || text[name].length > max) {
      errors[name] = `${label} must be ${min}-${max} characters`;
    }
  }

  if (!isCategory(input.category)) errors.category = "Choose a category";

  const location = await findLocation(
    String(input.city_code),
    String(input.barangay_code),
  );
  if (!input.city_code) errors.city_code = "Choose a city";
  else if (!location) errors.barangay_code = "Choose a barangay";

  const [error] = Object.values(errors);
  if (error || !location) {
    return { ok: false, errors, error: error ?? "Choose a barangay" };
  }
  return {
    ok: true,
    fields: { ...text, category: input.category as string, ...location },
  };
}
