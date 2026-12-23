import { isCategory, type ItemInput } from "@/lib/items/item-fields";

// Browser only. What an Owner typed into "Post an item", so that leaving the
// page by accident does not lose it. It stays on the device, and photos are not
// part of it: they are too big for this storage.

const PREFIX = "hatag:item-draft:";

export const EMPTY_ITEM: ItemInput = {
  title: "",
  description: "",
  category: "",
  city_code: "",
  barangay_code: "",
};

/** The stored text. A string, because React compares it between renders. */
export function readDraft(userId: string): string | null {
  try {
    return localStorage.getItem(PREFIX + userId);
  } catch {
    // Storage can be switched off.
    return null;
  }
}

/** Returns null when there is nothing worth restoring. */
export function parseDraft(stored: string | null): ItemInput | null {
  if (!stored) return null;
  let saved: Record<string, unknown> | null;
  try {
    saved = JSON.parse(stored);
  } catch {
    return null;
  }
  const draft = { ...EMPTY_ITEM };
  for (const name of Object.keys(draft) as (keyof ItemInput)[]) {
    const value = saved?.[name];
    if (typeof value === "string") draft[name] = value;
  }
  // The list may have changed since.
  if (!isCategory(draft.category)) draft.category = "";
  return isEmpty(draft) ? null : draft;
}

export function saveDraft(userId: string, input: ItemInput) {
  try {
    if (isEmpty(input)) localStorage.removeItem(PREFIX + userId);
    else localStorage.setItem(PREFIX + userId, JSON.stringify(input));
  } catch {
    // Full, or switched off. The form works without it.
  }
}

/** For when a user leaves this device: the next person must not read them. */
export function clearDrafts() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // Then there are none either.
  }
}

function isEmpty(input: ItemInput) {
  return Object.values(input).every((value) => value.trim() === "");
}
