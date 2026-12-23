// The rules for an Item's text fields, for the forms and the route handlers.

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
  city: { label: "City", min: 2, max: 50, multiline: false },
  barangay: { label: "Barangay", min: 2, max: 50, multiline: false },
};

export type ItemFields = Record<keyof typeof TEXT_RULES | "category", string>;
export type ItemFieldErrors = Partial<ItemFields>;

type Validated =
  | { ok: true; fields: ItemFields }
  | { ok: false; errors: ItemFieldErrors; error: string };

/**
 * Tidies and checks an Item's text fields. When something is wrong, `errors`
 * has a message for each bad field and `error` is the first of them.
 */
export function validateItemFields(input: Record<string, unknown>): Validated {
  const fields = {} as ItemFields;
  const errors: ItemFieldErrors = {};

  for (const name of Object.keys(TEXT_RULES) as (keyof typeof TEXT_RULES)[]) {
    const { label, min, max, multiline } = TEXT_RULES[name];
    const raw = input[name];
    const text = typeof raw === "string" ? raw.trim() : "";
    fields[name] = multiline ? text : text.replace(/\s+/g, " ");

    if (!fields[name]) {
      errors[name] = `${label} is required`;
    } else if (fields[name].length < min || fields[name].length > max) {
      errors[name] = `${label} must be ${min}-${max} characters`;
    }
  }

  if (isCategory(input.category)) {
    fields.category = input.category as string;
  } else {
    errors.category = "Choose a category";
  }

  const [error] = Object.values(errors);
  return error ? { ok: false, errors, error } : { ok: true, fields };
}
