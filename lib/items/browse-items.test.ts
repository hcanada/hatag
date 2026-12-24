import { afterEach, describe, expect, it, vi } from "vitest";
import { browseItems } from "./browse-items";

/** Answers one query after the other, and records the calls on them. */
function fakeSupabase(...results: object[]) {
  const calls: unknown[][] = [];
  const query: object = new Proxy(
    {},
    {
      get: (_, name) =>
        name === "then"
          ? (done: (value: object) => void) => done(results.shift()!)
          : (...args: unknown[]) => {
              calls.push([name, ...args]);
              return query;
            },
    },
  );
  return { calls, client: query as never };
}

afterEach(() => vi.restoreAllMocks());

describe("browseItems", () => {
  it("lists the newest without searching", async () => {
    const { client, calls } = fakeSupabase({ data: [{ id: 2 }, { id: 1 }], error: null });
    expect(await browseItems(client, { q: "  " }, 24, 25)).toEqual([{ id: 2 }, { id: 1 }]);
    expect(calls).toContainEqual(["range", 24, 48]);
    expect(calls).toContainEqual(["eq", "status", "available"]);
    expect(calls.some(([name]) => name === "rpc")).toBe(false);
  });

  it.each([{}, { q: "crib" }])("filters by category and by the city alone, with %o", async (search) => {
    const { client, calls } = fakeSupabase({ data: [], error: null });
    await browseItems(client, { ...search, category: "baby", province: "1", city: "2" }, 0, 25);
    expect(calls).toContainEqual(["eq", "category", "baby"]);
    expect(calls).toContainEqual(["eq", "city_code", "2"]);
    expect(calls).not.toContainEqual(["eq", "province_code", "1"]);
  });

  it("keeps the order of the search", async () => {
    const { client, calls } = fakeSupabase(
      { data: [{ id: 3 }, { id: 9 }, { id: 5 }], error: null },
      { data: [{ id: 5 }, { id: 9 }, { id: 3 }], error: null },
    );
    expect(await browseItems(client, { q: "crib", province: "1" }, 0, 25)).toEqual([{ id: 3 }, { id: 9 }, { id: 5 }]);
    expect(calls).toContainEqual(["rpc", "search_items", { p_query: "crib" }]);
    expect(calls).toContainEqual(["eq", "province_code", "1"]);
    expect(calls).toContainEqual(["range", 0, 24]);
  });

  it("is null after a failure, never an empty list", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const down = { data: null, error: { message: "down" } };
    expect(await browseItems(fakeSupabase(down).client, {}, 0, 25)).toBeNull();
    expect(await browseItems(fakeSupabase(down).client, { q: "x" }, 0, 25)).toBeNull();
    const found = { data: [{ id: 3 }], error: null };
    expect(await browseItems(fakeSupabase(found, down).client, { q: "x" }, 0, 25)).toBeNull();
  });
});
