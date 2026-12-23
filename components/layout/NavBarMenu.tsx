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
  SunMoon,
  UserRoundPen,
} from "lucide-react";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NavBarMenu({
  data,
}: {
  data: Pick<Profile, "username" | "first_name" | "last_name">;
}) {
  const { username } = data;
  const supabase = createClient();
  const route = useRouter();

  const { theme, setTheme } = useTheme();

  const handleChangeTheme = async () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return console.error("Error signing out:", error.message);
    route.refresh();
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Avatar className="md:size-10">
          <AvatarFallback className="bg-primary/15 font-serif text-primary capitalize">
            {data.first_name?.[0]}
            {data.last_name?.[0]}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="start">
        <DropdownMenuLabel>My Account</DropdownMenuLabel>
        <DropdownMenuGroup>
          <Link href={"/@" + username}>
            <DropdownMenuItem>
              <UserRoundPen /> Profile
            </DropdownMenuItem>
          </Link>
          <Link href="/my-claims">
            <DropdownMenuItem>
              <HandHeart /> My claims
            </DropdownMenuItem>
          </Link>
          <Link href="/requests">
            <DropdownMenuItem>
              <Inbox /> Claims on my items
            </DropdownMenuItem>
          </Link>
          <DropdownMenuItem onClick={handleChangeTheme}>
            <SunMoon /> {theme === "dark" ? "Light Mode" : "Dark Mode"}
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
