import { describe, expect, it } from "vitest";
import { groupClaims } from "./group-claims";

const claim = (id: number, item_id: number, day: string) => ({
  id,
  item_id,
  created_at: `2026-12-${day}T00:00:00Z`,
});

describe("groupClaims", () => {
  it("puts the Item with the newest Claim first, and who asked first on top", () => {
    const groups = groupClaims([
      claim(1, 7, "03"),
      claim(2, 8, "02"),
      claim(3, 7, "01"),
      claim(4, 9, "04"),
      claim(5, 7, "02"),
    ]);
    expect(
      groups.map(({ itemId, claims }) => [itemId, claims.map(({ id }) => id)]),
    ).toEqual([
      [9, [4]],
      [7, [3, 5, 1]],
      [8, [2]],
    ]);
  });

  it("has nothing to group without Claims", () => {
    expect(groupClaims([])).toEqual([]);
  });
});
