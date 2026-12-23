import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadEditableItem, loadItem } from "./load-item";

type Row = Record<string, unknown>;

// An in-memory `items` table with just the filters the loader uses.
function fakeItems(rows: Row[], error: Error | null = null) {
  const query = (found: Row[]) => ({
    select: () => query(found),
    eq: (key: string, value: unknown) =>
      query(found.filter((row) => row[key] === value)),
    is: (key: string, value: unknown) =>
      query(found.filter((row) => row[key] === value)),
    maybeSingle: async () => ({ data: error ? null : (found[0] ?? null), error }),
  });
  return { from: () => query(rows) } as unknown as Pick<SupabaseClient, "from">;
}

const item = (changes: Row = {}): Row => ({
  id: 7,
  user_id: "owner",
  status: "available",
  deleted_at: null,
  ...changes,
});

afterEach(() => vi.restoreAllMocks());

describe("loadItem", () => {
  it.each(["available", "reserved", "claimed"])(
    "shows an Item that is %s to anyone",
    async (status) => {
      expect(await loadItem(fakeItems([item({ status })]), "7")).toMatchObject({
        ok: true,
      });
    },
  );

  it("does not find a Deleted Item", async () => {
    const deleted = fakeItems([item({ deleted_at: "2026-12-23" })]);
    expect(await loadItem(deleted, "7")).toMatchObject({ status: 404 });
  });
});

describe("loadEditableItem", () => {
  it("returns an Available Item to its Owner", async () => {
    expect(await loadEditableItem(fakeItems([item()]), "owner", "7")).toEqual({
      ok: true,
      item: item(),
    });
  });

  it.each([
    ["an invalid ID", item(), "owner", "abc", 400],
    ["an unknown Item", item(), "owner", "8", 404],
    ["a Deleted Item", item({ deleted_at: "2026-12-23" }), "owner", "7", 404],
    ["someone else's Item", item(), "other", "7", 403],
    ["a Reserved Item", item({ status: "reserved" }), "owner", "7", 409],
    ["a Claimed Item", item({ status: "claimed" }), "owner", "7", 409],
    ["someone else's Reserved Item", item({ status: "reserved" }), "other", "7", 403],
  ])("refuses %s", async (_, row, userId, id, status) => {
    expect(await loadEditableItem(fakeItems([row]), userId, id)).toMatchObject({
      ok: false,
      status,
    });
  });

  it("does not report a database error as a missing Item", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = fakeItems([], new Error("db detail"));
    expect(await loadEditableItem(broken, "owner", "7")).toEqual({
      ok: false,
      status: 500,
      error: "Something went wrong",
    });
  });
});
