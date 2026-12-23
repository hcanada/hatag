"use client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Profile } from "@/components/types/item";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  HandHeart,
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
import { loginError } from "@/lib/auth/login-error";
import { toast } from "sonner";

export default function NavBarMenu({
  data,
}: {
  data: Pick<Profile, "username" | "first_name" | "last_name">;
}) {
  const { username } = data;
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
    toast.success("You are logged out", { id });
    route.refresh();
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Avatar className="md:size-10">
            <AvatarFallback className="bg-primary/15 font-serif text-primary capitalize">
              {data.first_name?.[0]}
              {data.last_name?.[0]}
            </AvatarFallback>
          </Avatar>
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
            <Link href="/requests">
              <Inbox /> Claims on my items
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
