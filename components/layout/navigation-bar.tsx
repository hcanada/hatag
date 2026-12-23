"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** Gives up when a link leads nowhere, for example without a connection. */
const LONGEST_WAIT_MS = 15_000;

/**
 * A thin bar at the top of the screen, from the click on a link until the next
 * page shows. Without it, a click seems to do nothing while the page loads.
 */
export default function NavigationBar() {
  const query = useSearchParams().toString();
  const here = usePathname() + (query && `?${query}`);
  // The page that was open at the click.
  const [leaving, setLeaving] = useState<string | null>(null);
  if (leaving !== null && leaving !== here) setLeaving(null);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (leadsToAnotherPage(event)) setLeaving(here);
    };
    // Before the click reaches Next.js, which cancels it to load the page itself.
    document.addEventListener("click", handleClick, { capture: true });
    return () =>
      document.removeEventListener("click", handleClick, { capture: true });
  }, [here]);

  useEffect(() => {
    if (leaving === null) return;
    const timer = setTimeout(() => setLeaving(null), LONGEST_WAIT_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  if (leaving === null) return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading the page"
      className="fixed inset-x-0 top-0 z-60 h-1 origin-left bg-primary animate-page-loading"
    />
  );
}

/** Whether this click opens another page of this site, in this tab. */
function leadsToAnotherPage(event: MouseEvent): boolean {
  if (event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  const link = (event.target as Element | null)?.closest?.("a");
  if (!link?.href || link.hasAttribute("download")) return false;
  if (link.target && link.target !== "_self") return false;

  const { origin, pathname, search } = window.location;
  return (
    link.origin === origin &&
    (link.pathname !== pathname || link.search !== search)
  );
}
