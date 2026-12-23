import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearDrafts,
  EMPTY_ITEM,
  parseDraft,
  readDraft,
  saveDraft,
} from "./item-draft";

const chair = { ...EMPTY_ITEM, title: "Chair", category: "furniture" };

/** Like localStorage: the entries are its own keys, the methods are not. */
function fakeStorage(): Storage {
  return Object.create({
    getItem(this: Record<string, string>, key: string) {
      return Object.hasOwn(this, key) ? this[key] : null;
    },
    setItem(this: Record<string, string>, key: string, value: string) {
      this[key] = value;
    },
    removeItem(this: Record<string, string>, key: string) {
      delete this[key];
    },
  });
}

beforeEach(() => vi.stubGlobal("localStorage", fakeStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("item drafts", () => {
  it("restores what was typed, for that user only", () => {
    saveDraft("ana", chair);
    expect(parseDraft(readDraft("ana"))).toEqual(chair);
    expect(readDraft("ben")).toBeNull();
  });

  it("forgets a draft that was emptied again", () => {
    saveDraft("ana", chair);
    saveDraft("ana", { ...EMPTY_ITEM, title: "  " });
    expect(readDraft("ana")).toBeNull();
  });

  it("clears every draft, and nothing else on the device", () => {
    saveDraft("ana", chair);
    saveDraft("ben", chair);
    localStorage.setItem("theme", "dark");
    clearDrafts();
    expect(readDraft("ana") ?? readDraft("ben")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it.each([
    [null, null],
    ["not json", null],
    ["null", null],
    ["{}", null],
    ['{"title":"Chair","category":"cars","price":5,"city_code":7}', { ...EMPTY_ITEM, title: "Chair" }],
  ])("reads %s safely", (stored, draft) => {
    expect(parseDraft(stored)).toEqual(draft);
  });

  it("does not break the form when storage is switched off", () => {
    const blocked = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => saveDraft("ana", chair)).not.toThrow();
    expect(readDraft("ana")).toBeNull();
  });
});
