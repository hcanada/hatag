"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Calls `onShown` on every page change and whenever the tab is shown again. */
export function usePageShown(onShown: () => void) {
  const pathname = usePathname();
  const latest = useRef(onShown);
  useEffect(() => {
    latest.current = onShown;
  });

  useEffect(() => {
    const runIfVisible = () => {
      if (document.visibilityState === "visible") latest.current();
    };
    runIfVisible();
    document.addEventListener("visibilitychange", runIfVisible);
    return () => document.removeEventListener("visibilitychange", runIfVisible);
  }, [pathname]);
}
