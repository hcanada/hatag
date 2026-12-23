import { CirclePlus, HandHeart, House, Search } from "lucide-react";

/** The main links, for the NavBar and for the BottomBar on phones. */
export const MAIN_LINKS = [
  { href: "/", label: "Home", icon: House },
  { href: "/items", label: "Browse", icon: Search },
  { href: "/upload", label: "Post", icon: CirclePlus },
  { href: "/my-claims", label: "My claims", icon: HandHeart },
];

/** An Item's page counts as Browse. */
export function isCurrentLink(href: string, pathname: string) {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}
