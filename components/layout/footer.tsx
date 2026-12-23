"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  // An open Chat fills the whole screen.
  if (pathname.startsWith("/messages/")) return null;

  return (
    <footer className="border-t border-border/60">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 px-6 py-6 text-sm text-muted-foreground md:px-10 lg:px-16">
        <p>Share and receive freely in your community.</p>
        <nav aria-label="Legal" className="flex gap-6">
          <Link
            href="/privacy"
            className="hover:text-foreground transition-colors"
          >
            Privacy policy
          </Link>
          <Link
            href="/terms"
            className="hover:text-foreground transition-colors"
          >
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
