import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findImageError, removeItemImages, saveItemImages } from "./item-images";

const PUBLIC = "https://x.supabase.co/storage/v1/object/public/items/";
const url = (path: string) => PUBLIC + path;

// An in-memory bucket.
function fakeStorage(paths: string[] = []) {
  const stored = new Set(paths);
  const fail = { uploadAfter: Infinity, remove: false };
  let uploads = 0;
  const bucket = {
    upload: async (path: string) => {
      if (uploads++ >= fail.uploadAfter) return { error: new Error("upload") };
      stored.add(path);
      return { error: null };
    },
    getPublicUrl: (path: string) => ({ data: { publicUrl: url(path) } }),
    remove: async (removed: string[]) => {
      if (fail.remove) return { error: new Error("remove") };
      removed.forEach((path) => stored.delete(path));
      return { error: null };
    },
  };
  const client = { storage: { from: () => bucket } };
  return {
    stored,
    fail,
    client: client as unknown as Pick<SupabaseClient, "storage">,
  };
}

function image(name = "photo.jpg", type = "image/jpeg", size = 1) {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

const saveOk = () =>
  vi.fn(async (images: string[]) => ({ data: images, error: null }));

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  log = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("findImageError", () => {
  const MB = 1024 * 1024;
  it.each([
    ["no images", [], 0, "at least one photo"],
    ["more than five in total", [image(), image()], 4, "up to 5 photos"],
    ["a GIF", [image("a.gif", "image/gif")], 0, "Use JPG, PNG or WebP"],
    ["an odd type name", [image("a", "constructor")], 0, "Invalid file type"],
    ["a file over 10MB", [image("a.jpg", "image/jpeg", 10 * MB + 1)], 0, "Max size is 10MB"],
  ])("refuses %s", (_, files, kept, message) => {
    expect(findImageError(files, kept)).toContain(message);
  });

  it("allows one to five images of up to 10MB", () => {
    expect(findImageError([], 1)).toBeNull();
    expect(findImageError([image("a.webp", "image/webp", 10 * MB)], 4)).toBeNull();
  });
});

describe("saveItemImages", () => {
  it("stores new images in the user's folder, with an extension from the type", async () => {
    const { client, stored } = fakeStorage();
    const save = saveOk();
    const files = [image("evil.html", "image/png"), image()];
    const result = await saveItemImages(client, { userId: "u1", files }, save);

    const paths = [...stored];
    expect(paths[0]).toMatch(/^u1\/[0-9a-f-]{36}\.png$/);
    expect(paths[1]).toMatch(/^u1\/[0-9a-f-]{36}\.jpg$/);
    expect(result).toEqual({ ok: true, data: paths.map(url) });
  });

  it("keeps, adds and removes images on an edit", async () => {
    const { client, stored } = fakeStorage(["old-a.jpg", "u1/b.jpg"]);
    const result = await saveItemImages(
      client,
      {
        userId: "u1",
        files: [image()],
        current: [url("old-a.jpg"), url("u1/b.jpg")],
        kept: [url("u1/b.jpg")],
      },
      saveOk(),
    );

    const added = [...stored].find((path) => path !== "u1/b.jpg")!;
    expect(result).toEqual({ ok: true, data: [url("u1/b.jpg"), url(added)] });
    expect(stored).toEqual(new Set(["u1/b.jpg", added]));
  });

  it("refuses a kept image that is not on the Item", async () => {
    const { client, stored } = fakeStorage(["u1/a.jpg", "u2/b.jpg"]);
    const save = saveOk();
    const result = await saveItemImages(
      client,
      { userId: "u1", files: [], current: [url("u1/a.jpg")], kept: [url("u2/b.jpg")] },
      save,
    );
    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(save).not.toHaveBeenCalled();
    expect(stored.size).toBe(2);
  });

  it("counts a repeated kept image once", async () => {
    const { client } = fakeStorage(["a.jpg"]);
    const result = await saveItemImages(
      client,
      { userId: "u1", files: [], current: [url("a.jpg")], kept: [url("a.jpg"), url("a.jpg")] },
      saveOk(),
    );
    expect(result).toEqual({ ok: true, data: [url("a.jpg")] });
  });

  it("refuses to leave an Item without images", async () => {
    const { client, stored } = fakeStorage(["a.jpg"]);
    const save = saveOk();
    const result = await saveItemImages(
      client,
      { userId: "u1", files: [], current: [url("a.jpg")], kept: [] },
      save,
    );
    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(stored.size).toBe(1);
  });

  it("removes only the new images when an upload fails", async () => {
    const { client, stored, fail } = fakeStorage(["a.jpg"]);
    fail.uploadAfter = 1;
    const save = saveOk();
    const result = await saveItemImages(
      client,
      { userId: "u1", files: [image(), image()], current: [url("a.jpg")], kept: [] },
      save,
    );
    expect(result).toMatchObject({ ok: false, status: 500 });
    expect(save).not.toHaveBeenCalled();
    expect(stored).toEqual(new Set(["a.jpg"]));
  });

  it("removes only the new images when saving fails", async () => {
    const { client, stored } = fakeStorage(["a.jpg"]);
    const result = await saveItemImages(
      client,
      { userId: "u1", files: [image()], current: [url("a.jpg")], kept: [] },
      async () => ({ data: null, error: new Error("db detail") }),
    );
    expect(result).toEqual({ ok: false, status: 500, error: "Something went wrong" });
    expect(stored).toEqual(new Set(["a.jpg"]));
  });

  it("still succeeds when removing the old images fails", async () => {
    const { client, fail } = fakeStorage(["a.jpg", "b.jpg"]);
    fail.remove = true;
    const result = await saveItemImages(
      client,
      { userId: "u1", files: [], current: [url("a.jpg"), url("b.jpg")], kept: [url("b.jpg")] },
      saveOk(),
    );
    expect(result).toEqual({ ok: true, data: [url("b.jpg")] });
    expect(log).toHaveBeenCalledOnce();
  });
});

describe("removeItemImages", () => {
  it("skips URLs that are not in the bucket", async () => {
    const { client, stored } = fakeStorage(["a b.jpg", "c.jpg"]);
    await removeItemImages(client, ["https://evil.test/c.jpg", url("a%20b.jpg"), url("%")]);
    expect(stored).toEqual(new Set(["c.jpg"]));
  });
});
