"use client";
import { usePageShown } from "@/components/layout/use-page-shown";
import { useCallback, useEffect, useRef, useState } from "react";

const CHANGED = "hatag:nav-count-changed";

/** Counts again, for example because a Message was read. */
export function announceCountChanged(url: string) {
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: url }));
}

/**
 * A number in the NavBar, from a GET route that answers `{ count }`. It loads on
 * each page change, when the tab is shown again, and when it is announced.
 */
export function useNavCount(url: string): number {
  const [count, setCount] = useState(0);
  // Only the latest load may change the screen.
  const latestLoad = useRef(0);

  const load = useCallback(async () => {
    const thisLoad = ++latestLoad.current;
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const body: { count: number } = await res.json();
      if (thisLoad === latestLoad.current) setCount(body.count);
    } catch {
      // Offline, or the page is closing. Keep the last count.
    }
  }, [url]);

  usePageShown(load);
  useEffect(() => {
    const loadIfMine = (event: Event) => {
      if ((event as CustomEvent<string>).detail === url) load();
    };
    window.addEventListener(CHANGED, loadIfMine);
    return () => window.removeEventListener(CHANGED, loadIfMine);
  }, [load, url]);

  return count;
}
