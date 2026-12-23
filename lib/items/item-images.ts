import type { Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

// The rules for an Item's images, and every read and write of the Storage
// bucket. The forms use the rules; the route handlers use the rest.
// The bucket and its insert policy enforce type, size and folder again.

const BUCKET = "items";
export const MAX_IMAGES = 5;
const MAX_SIZE_MB = 10;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** For the `accept` attribute of a file input. */
export const IMAGE_TYPES = Object.keys(EXTENSIONS).join(",");

/** Returns why these images are not allowed on one Item, or null. */
export function findImageError(files: File[], keptCount = 0): string | null {
  const count = files.length + keptCount;
  if (count === 0) return "Add at least one photo";
  if (count > MAX_IMAGES) return `You can add up to ${MAX_IMAGES} photos`;

  for (const file of files) {
    if (!Object.hasOwn(EXTENSIONS, file.type)) {
      return `Invalid file type: ${file.name}. Use JPG, PNG or WebP`;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      return `File too large: ${file.name}. Max size is ${MAX_SIZE_MB}MB`;
    }
  }
  return null;
}

type Storage = Pick<SupabaseClient, "storage">;

type SaveResult<T> = { ok: true; data: T } | Failure;

type ImageChange = {
  userId: string;
  files: File[];
  /** The Item's images now. Leave out for a new Item. */
  current?: string[];
  /** The current images the Owner wants to keep. */
  kept?: string[];
};

/**
 * Uploads the new images, calls `save` with the Item's full list of image URLs,
 * then removes the images that were not kept. If an upload or `save` fails, the
 * new images are removed and the current ones are left alone.
 */
export async function saveItemImages<T>(
  supabase: Storage,
  { userId, files, current = [], kept = [] }: ImageChange,
  save: (images: string[]) => PromiseLike<{ data: T; error: unknown }>,
): Promise<SaveResult<T>> {
  if (kept.some((url) => !current.includes(url))) {
    return {
      ok: false,
      status: 400,
      error: "The photos have changed. Refresh the page and try again.",
    };
  }
  const keptImages = current.filter((url) => kept.includes(url));

  const error = findImageError(files, keptImages.length);
  if (error) return { ok: false, status: 400, error };

  const bucket = supabase.storage.from(BUCKET);
  const added: string[] = [];

  const undo = async (reason: string, cause: unknown): Promise<SaveResult<T>> => {
    console.error(reason, cause);
    await removeItemImages(supabase, added);
    return { ok: false, status: 500, error: "Something went wrong" };
  };

  for (const file of files) {
    const path = `${userId}/${crypto.randomUUID()}.${EXTENSIONS[file.type]}`;
    const { error: uploadError } = await bucket.upload(path, file);
    if (uploadError) return undo("Image upload failed", uploadError);
    added.push(bucket.getPublicUrl(path).data.publicUrl);
  }

  const { data, error: saveError } = await save([...keptImages, ...added]);
  if (saveError) return undo("Saving the Item failed", saveError);

  await removeItemImages(
    supabase,
    current.filter((url) => !kept.includes(url)),
  );
  return { ok: true, data };
}

/**
 * Best effort: a failure is logged and never thrown, because by now the Item
 * itself is already saved or deleted.
 */
export async function removeItemImages(supabase: Storage, urls: string[]) {
  const paths = urls.map(toPath).filter((path) => path !== null);
  if (paths.length === 0) return;

  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) console.error("Removing images failed", paths, error);
}

/**
 * Removes every file the user ever uploaded, for when they delete their
 * account. Returns false when some may be left.
 */
export async function removeAllImages(
  supabase: Storage,
  userId: string,
): Promise<boolean> {
  const bucket = supabase.storage.from(BUCKET);
  while (true) {
    const { data: files, error } = await bucket.list(userId, { limit: 100 });
    if (error) {
      console.error("Listing the user's images failed", error);
      return false;
    }
    if (files.length === 0) return true;

    const { data: removed, error: removeError } = await bucket.remove(
      files.map(({ name }) => `${userId}/${name}`),
    );
    // Storage skips files it may not remove, without an error.
    if (removeError || removed.length === 0) {
      console.error("Removing the user's images failed", removeError);
      return false;
    }
  }
}

function toPath(url: string): string | null {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  try {
    return decodeURI(url.slice(index + marker.length));
  } catch {
    return null;
  }
}
