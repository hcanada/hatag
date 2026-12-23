"use client";
import { cn } from "@/lib/utils";
import { CirclePlus, HandHeart, House, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home", icon: House },
  { href: "/items", label: "Browse", icon: Search },
  { href: "/upload", label: "Post", icon: CirclePlus },
  { href: "/my-claims", label: "My claims", icon: HandHeart },
];

/** The main links on a phone, where the NavBar has no room for them. */
export default function BottomBar() {
  const pathname = usePathname();
  // An open Chat has its own box at the bottom of the screen.
  if (pathname.startsWith("/messages/")) return null;

  return (
    <>
      {/* Keeps the end of the page from hiding behind the bar. */}
      <div aria-hidden className="h-16 md:hidden" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 md:hidden border-t border-border/60 bg-background/95 backdrop-blur-md"
      >
        <ul className="grid h-16 grid-cols-4">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const isCurrent = pathname === href;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                    isCurrent ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
