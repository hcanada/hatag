/**
 * Where to go after logging in. Anyone can write the `redirect` in a link to
 * the login page, so it only counts when it stays on this site.
 */
export function safeRedirect(redirect: string | null): string {
  if (!redirect?.startsWith("/")) return "/";

  // Parsed the way browsers do it: "//evil.com" and "/\evil.com" are links to
  // another site, although they start with a slash.
  const here = "http://hatag.invalid";
  const url = URL.canParse(redirect, here) ? new URL(redirect, here) : null;
  if (url?.origin !== here) return "/";

  const path = url.pathname + url.search + url.hash;
  // "/..//evil.com" only turns into such a link here.
  return path.startsWith("//") ? "/" : path;
}

/** A link to log in or sign up that comes back to `redirect` afterwards. */
export function authPath(
  page: "/login" | "/signup",
  redirect: string | null,
): string {
  const path = safeRedirect(redirect);
  return path === "/" ? page : `${page}?redirect=${encodeURIComponent(path)}`;
}
