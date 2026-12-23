import { describe, expect, it } from "vitest";
import { CATEGORIES, categoryLabel, validateItemFields } from "./item-fields";

const valid = {
  title: "Wooden chair",
  description: "Sturdy, with a few scratches.",
  category: "furniture",
  city: "Quezon City",
  barangay: "Commonwealth",
};

describe("validateItemFields", () => {
  it("accepts valid fields and drops anything else", () => {
    expect(validateItemFields({ ...valid, status: "claimed" })).toEqual({
      ok: true,
      fields: valid,
    });
  });

  it("tidies spaces, and keeps line breaks only in the description", () => {
    const result = validateItemFields({
      ...valid,
      title: "  Wooden \n chair ",
      description: "  Sturdy.\n\nPick up only. ",
    });
    expect(result).toMatchObject({
      ok: true,
      fields: {
        title: "Wooden chair",
        description: "Sturdy.\n\nPick up only.",
      },
    });
  });

  it.each([
    ["title", "ab", "Title must be 3-100 characters"],
    ["title", "x".repeat(101), "Title must be 3-100 characters"],
    ["title", "     ", "Title is required"],
    ["description", "too short", "Description must be 10-1000 characters"],
    ["city", null, "City is required"],
    ["barangay", new File([], "x"), "Barangay is required"],
    ["category", "Furniture", "Choose a category"],
    ["category", undefined, "Choose a category"],
  ])("refuses %s %o", (field, value, message) => {
    expect(validateItemFields({ ...valid, [field]: value })).toEqual({
      ok: false,
      errors: { [field]: message },
      error: message,
    });
  });

  it("reports every bad field at once", () => {
    const result = validateItemFields({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(
        Object.keys(valid).sort(),
      );
    }
  });
});

describe("categories", () => {
  it("have unique codes", () => {
    expect(new Set(CATEGORIES.map((c) => c.code)).size).toBe(12);
  });

  it("show the label, or the stored text when the code is unknown", () => {
    expect(categoryLabel("kitchen-home")).toBe("Kitchen & Home");
    expect(categoryLabel("Drinkware")).toBe("Drinkware");
  });
});
