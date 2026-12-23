import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { preparePhotos } from "./prepare-photos";

// A stand-in for the browser's canvas. An encoded photo's size is
// width x height x quality x bytesPerPixel.
let bytesPerPixel: number;
let drawn: { width: number; height: number }[];

function stubBrowser(width: number, height: number) {
  vi.stubGlobal("createImageBitmap", async (file: File) => {
    if (file.name.startsWith("broken")) throw new Error("decode");
    return { width, height, close: () => {} };
  });
  vi.stubGlobal("document", {
    createElement: () => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({
          fillRect: () => {},
          drawImage: () =>
            drawn.push({ width: canvas.width, height: canvas.height }),
        }),
        toBlob: (done: (b: Blob) => void, type: string, quality: number) => {
          const size = canvas.width * canvas.height * quality * bytesPerPixel;
          done(new Blob([new Uint8Array(Math.round(size))], { type }));
        },
      };
      return canvas;
    },
  });
}

const photo = (name = "IMG_1.png", type = "image/png") =>
  new File(["x"], name, { type });

beforeEach(() => {
  bytesPerPixel = 0.2;
  drawn = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function prepareOne() {
  const result = await preparePhotos([photo()], 0);
  if (!result.ok) throw new Error(result.error);
  return result.photos[0];
}

describe("preparePhotos", () => {
  it("shrinks a large photo to 1600px and turns it into a JPEG", async () => {
    stubBrowser(4000, 3000);
    const result = await prepareOne();
    expect(drawn).toEqual([{ width: 1600, height: 1200 }]);
    expect(result).toMatchObject({ name: "IMG_1.jpg", type: "image/jpeg" });
  });

  it("does not enlarge a small photo", async () => {
    stubBrowser(300, 200);
    await prepareOne();
    expect(drawn).toEqual([{ width: 300, height: 200 }]);
  });

  it.each([0.5, 1.5])(
    "keeps a detailed photo under 800KB (%d bytes per pixel)",
    async (bytes) => {
      bytesPerPixel = bytes;
      stubBrowser(4000, 4000);
      expect((await prepareOne()).size).toBeLessThanOrEqual(800 * 1024);
    },
  );

  it("refuses too many photos before reading any", async () => {
    stubBrowser(10, 10);
    const result = await preparePhotos([photo(), photo()], 4);
    expect(result).toEqual({ ok: false, error: "You can add up to 5 photos" });
    expect(drawn).toEqual([]);
  });

  it("refuses a GIF and an unreadable photo by name", async () => {
    stubBrowser(10, 10);
    expect(await preparePhotos([photo("a.gif", "image/gif")], 0)).toMatchObject({
      error: expect.stringContaining("a.gif"),
    });
    expect(await preparePhotos([photo("broken.png")], 0)).toEqual({
      ok: false,
      error: "Could not read broken.png. Try another photo.",
    });
  });
});
