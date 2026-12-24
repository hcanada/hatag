import { afterEach, describe, expect, it, vi } from "vitest";
import { loadSavedIds, loadSavedItems, setSaved } from "./saved-items";

/** Records the calls on a query, and answers with `result`. */
function fakeSupabase(result: object) {
  const calls: unknown[][] = [];
  const query: object = new Proxy(
    {},
    {
      get: (_, name) =>
        name === "then"
          ? (done: (value: object) => void) => done(result)
          : (...args: unknown[]) => {
              calls.push([name, ...args]);
              return query;
            },
    },
  );
  return { calls, client: query as never };
}

afterEach(() => vi.restoreAllMocks());

describe("setSaved", () => {
  it("saves an Item", async () => {
    const { client, calls } = fakeSupabase({ error: null });
    expect(await setSaved(client, "ana", 7, true)).toEqual({ ok: true });
    expect(calls).toEqual([["from", "saved_items"], ["insert", { item_id: 7 }]]);
  });

  it("removes only the user's own", async () => {
    const { client, calls } = fakeSupabase({ error: null });
    expect(await setSaved(client, "ana", 7, false)).toEqual({ ok: true });
    expect(calls.slice(1)).toEqual([["delete"], ["eq", "user_id", "ana"], ["eq", "item_id", 7]]);
  });

  it.each([
    ["23505", { ok: true }],
    ["23503", { status: 404 }],
    ["08006", { status: 500 }],
  ])("handles the database error %s", async (code, result) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = fakeSupabase({ error: { code } });
    expect(await setSaved(client, "ana", 7, true)).toMatchObject(result);
  });

  it.each([undefined, null, "7", 0, 1.5])("refuses the ID %o", async (id) => {
    const { client, calls } = fakeSupabase({ error: null });
    expect(await setSaved(client, "ana", id, true)).toMatchObject({ status: 400 });
    expect(calls).toEqual([]);
  });
});

describe("loading Saved items", () => {
  it("does not ask about an empty list", async () => {
    const { client, calls } = fakeSupabase({ data: [], error: null });
    expect(await loadSavedIds(client, "ana", [])).toEqual(new Set());
    expect(calls).toEqual([]);
  });

  it("shows no hearts after a failure, but says that the list failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = fakeSupabase({ data: null, error: { message: "down" } });
    expect(await loadSavedIds(client, "ana", [7])).toEqual(new Set());
    expect(await loadSavedItems(client, "ana")).toBeNull();
  });

  it("leaves out Deleted Items", async () => {
    const { client, calls } = fakeSupabase({ data: [{ items: { id: 7 } }], error: null });
    expect(await loadSavedItems(client, "ana")).toEqual([{ id: 7 }]);
    expect(calls).toContainEqual(["is", "items.deleted_at", null]);
    expect(calls).toContainEqual(["eq", "user_id", "ana"]);
  });
});
