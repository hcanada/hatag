import { describe, expect, it } from "vitest";
import { CATEGORIES, categoryLabel, validateItemFields } from "./item-fields";

const input = {
  title: "Wooden chair",
  description: "Sturdy, with a few scratches.",
  category: "furniture",
  city_code: "1381300000",
  barangay_code: "1381300022",
};

describe("validateItemFields", () => {
  it("returns what to save, and drops anything else", async () => {
    expect(
      await validateItemFields({ ...input, status: "claimed", city: "Fake" }),
    ).toEqual({
      ok: true,
      fields: {
        ...input,
        province: "Metro Manila",
        province_code: "1300000000",
        city: "Quezon City",
        barangay: "Commonwealth",
      },
    });
  });

  it("tidies spaces, and keeps line breaks only in the description", async () => {
    const result = await validateItemFields({
      ...input,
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
    ["title", new File([], "x"), "Title is required"],
    ["description", "too short", "Description must be 10-1000 characters"],
    ["category", "Furniture", "Choose a category"],
    ["category", undefined, "Choose a category"],
    ["city_code", "", "Choose a city"],
    ["barangay_code", undefined, "Choose a barangay"],
    ["barangay_code", "1380300001", "Choose a barangay"],
  ])("refuses %s %o", async (field, value, message) => {
    expect(await validateItemFields({ ...input, [field]: value })).toEqual({
      ok: false,
      errors: { [field]: message },
      error: message,
    });
  });

  it("reports every bad field at once", async () => {
    expect(await validateItemFields({})).toMatchObject({
      ok: false,
      errors: {
        title: "Title is required",
        description: "Description is required",
        category: "Choose a category",
        city_code: "Choose a city",
      },
    });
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
