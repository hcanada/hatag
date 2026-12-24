"use client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  announceCountChanged,
  useNavCount,
} from "@/components/layout/use-nav-count";
import type { Profile } from "@/components/types/item";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  HandHeart,
  Heart,
  Inbox,
  LogOut,
  Settings,
  SunMoon,
  UserRoundPen,
} from "lucide-react";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { clearDrafts } from "@/lib/items/item-draft";
import { loginError } from "@/lib/auth/login-error";
import { toast } from "sonner";

const WAITING_URL = "/api/claims";

/** Tells the menu that a Claim was decided, so it counts again. */
export const announceClaimDecided = () => announceCountChanged(WAITING_URL);

export default function NavBarMenu({
  data,
}: {
  data: Pick<Profile, "username" | "first_name" | "last_name">;
}) {
  const { username } = data;
  // Claims that wait for this user's decision.
  const waiting = useNavCount(WAITING_URL);
  const supabase = createClient();
  const route = useRouter();

  // Not `theme`, which can be "system".
  const { resolvedTheme, setTheme } = useTheme();

  const handleChangeTheme = async () => {
    const newTheme = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(newTheme);
  };

  const handleSignOut = async () => {
    // The menu is closed by now, so the progress shows in the toast.
    const id = toast.loading("Logging out...");
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Error signing out:", error.message);
      toast.error(loginError(error), { id, duration: 5000 });
      return;
    }
    clearDrafts();
    toast.success("You are logged out", { id });
    route.refresh();
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={
            waiting > 0
              ? `Account menu, claims waiting: ${waiting}`
              : "Account menu"
          }
          className="relative rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Avatar className="md:size-10">
            <AvatarFallback className="bg-primary/15 font-serif text-primary capitalize">
              {data.first_name?.[0]}
              {data.last_name?.[0]}
            </AvatarFallback>
          </Avatar>
          {waiting > 0 && (
            <span className="absolute top-0 right-0 size-2.5 rounded-full bg-destructive ring-2 ring-background" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="start">
        <DropdownMenuLabel>My Account</DropdownMenuLabel>
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href={"/@" + username}>
              <UserRoundPen /> Profile
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/my-claims">
              <HandHeart /> My claims
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/saved">
              <Heart /> Saved
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/requests">
              <Inbox /> Claims on my items
              {waiting > 0 && (
                <span className="ml-auto min-w-5 h-5 px-1 rounded-full bg-destructive text-white text-[11px] font-bold flex items-center justify-center">
                  {waiting > 99 ? "99+" : waiting}
                </span>
              )}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <Settings /> Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleChangeTheme}>
            <SunMoon /> {resolvedTheme === "dark" ? "Light Mode" : "Dark Mode"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuItem onClick={handleSignOut}>
          <LogOut />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
