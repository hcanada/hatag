"use client";
import { isCurrentLink, MAIN_LINKS } from "@/components/layout/main-links";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** The main links in the NavBar. Phones have the BottomBar instead. */
export default function NavLinks({ isLoggedIn }: { isLoggedIn: boolean }) {
  const pathname = usePathname();
  const links = MAIN_LINKS.filter(
    ({ href }) => isLoggedIn || href !== "/my-claims",
  );
  return (
    <div className="hidden md:flex items-center gap-8">
      {links.map(({ href, label }) => {
        const isCurrent = isCurrentLink(href, pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "relative py-2 text-sm font-medium transition-colors",
              isCurrent
                ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}
