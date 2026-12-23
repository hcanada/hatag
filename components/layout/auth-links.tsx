"use client";
import { Button } from "@/components/ui/button";
import { authPath } from "@/lib/auth/safe-redirect";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** "Log in" and "Sign up" in the NavBar. Both lead back to the current page. */
export default function AuthLinks() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isAuthPage = pathname === "/login" || pathname === "/signup";
  const query = searchParams.toString();
  const comeBackTo = isAuthPage
    ? searchParams.get("redirect")
    : pathname + (query && `?${query}`);

  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="sm" asChild>
        <Link href={authPath("/login", comeBackTo)}>Log in</Link>
      </Button>
      <Button size="sm" asChild>
        <Link href={authPath("/signup", comeBackTo)}>Sign up</Link>
      </Button>
    </div>
  );
}
