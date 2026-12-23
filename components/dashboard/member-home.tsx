import LatestItems from "@/components/dashboard/latest-items";
import SeeEverything from "@/components/dashboard/see-everything";
import Wrapper from "@/components/layout/Wrapper";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { CirclePlus } from "lucide-react";
import Link from "next/link";

/** The home page for someone who is logged in: the newest Items at once. */
export default async function MemberHome({ userId }: { userId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("first_name")
    .eq("id", userId)
    .maybeSingle();
  // The greeting works without a name.
  if (error) console.error("Loading the name failed", error);

  return (
    <Wrapper className="max-w-7xl py-8 md:py-12">
      <div className="flex items-end justify-between gap-6 mb-8 flex-wrap">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-primary" />
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              Hello{data?.first_name && `, ${data.first_name}`}
            </p>
          </div>
          <h1 className="font-serif text-4xl md:text-5xl leading-tight">
            Recently shared
          </h1>
        </div>
        <div className="flex items-center gap-5">
          <Button asChild>
            <Link href="/upload">
              <CirclePlus className="size-4" />
              Post an item
            </Link>
          </Button>
          <SeeEverything />
        </div>
      </div>
      <LatestItems count={9} />
    </Wrapper>
  );
}
