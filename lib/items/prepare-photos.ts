import { findImageError } from "./item-images";

// Runs in the browser, before upload. Vercel refuses requests over about
// 4.5MB, so five photos plus the form fields have to fit in that.
const MAX_BYTES = 800 * 1024;
const MAX_SIDE = 1600;
const MIN_SIDE = 400;
const QUALITIES = [0.85, 0.7, 0.5];

type PreparedPhotos =
  | { ok: true; photos: File[] }
  | { ok: false; error: string };

/**
 * Checks the photos an Owner picked and shrinks them for upload. Redrawing a
 * photo also drops its hidden data, such as the GPS location where it was taken.
 *
 * @param imageCount how many images the Item already has
 */
export async function preparePhotos(
  picked: File[],
  imageCount: number,
): Promise<PreparedPhotos> {
  // Check the count first, so that nobody waits for 50 photos to be refused.
  const countError = findImageError([], imageCount + picked.length);
  if (countError) return { ok: false, error: countError };

  const photos: File[] = [];
  // One at a time: decoding several large photos at once can crash a phone.
  for (const file of picked) {
    const typeError = findImageError([new File([], file.name, { type: file.type })]);
    if (typeError) return { ok: false, error: typeError };
    try {
      photos.push(await shrink(file));
    } catch (error) {
      console.error("Could not read photo", error);
      return {
        ok: false,
        error: `Could not read ${file.name}. Try another photo.`,
      };
    }
  }
  return { ok: true, photos };
}

async function shrink(file: File): Promise<File> {
  // "from-image" applies the rotation that phones store as hidden data.
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  try {
    let blob: Blob | undefined;
    for (let side = MAX_SIDE; side >= MIN_SIDE; side /= 2) {
      const canvas = draw(bitmap, side);
      for (const quality of QUALITIES) {
        blob = await toJpeg(canvas, quality);
        if (blob.size <= MAX_BYTES) return toFile(blob, file.name);
      }
    }
    return toFile(blob!, file.name);
  } finally {
    bitmap.close();
  }
}

function draw(bitmap: ImageBitmap, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));

  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas context");
  // JPEG has no transparency; without this, see-through areas turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Encoding failed"))),
      "image/jpeg",
      quality,
    ),
  );
}

function toFile(blob: Blob, originalName: string): File {
  const name = originalName.replace(/\.[^.]*$/, "") || "photo";
  return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
}
