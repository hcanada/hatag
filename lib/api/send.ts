import { readError } from "@/lib/read-error";

type Sent<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Sends a change to one of our route handlers. Never throws: a lost connection
 * is a failure with a message too, so that a button cannot stay stuck.
 *
 * `body` is sent as JSON, except for FormData, which carries the photos.
 */
export async function send<T = unknown>(
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  body?: object,
): Promise<Sent<T>> {
  const isForm = body instanceof FormData;
  try {
    const res = await fetch(url, {
      method,
      headers:
        body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    });
    if (!res.ok) return { ok: false, error: await readError(res) };
    return { ok: true, data: await res.json() };
  } catch {
    // It may have arrived even so. Do not say that nothing happened.
    return {
      ok: false,
      error: "Could not reach Hatag. Check your connection and try again.",
    };
  }
}
