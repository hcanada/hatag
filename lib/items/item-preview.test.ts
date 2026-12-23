import { describe, expect, it } from "vitest";
import { itemPreview } from "./item-preview";

const item = {
  title: "Wooden Chair",
  description: "Sturdy.\n\n  Pick up only.",
  status: "available" as const,
  barangay: "Commonwealth",
  city: "Quezon City",
};

describe("itemPreview", () => {
  it.each([
    ["available", "Wooden Chair, free in Commonwealth, Quezon City"],
    ["reserved", "Wooden Chair (reserved)"],
    ["claimed", "Wooden Chair (already claimed)"],
  ] as const)("titles an Item that is %s", (status, title) => {
    expect(itemPreview({ ...item, status }).title).toBe(title);
  });

  it("puts the description on one line", () => {
    expect(itemPreview(item).description).toBe("Sturdy. Pick up only.");
  });

  it("shortens a long description without breaking an emoji", () => {
    const { description } = itemPreview({ ...item, description: "🪑".repeat(200) });
    expect(description).toBe("🪑".repeat(159) + "…");
  });
});
