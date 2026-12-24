import MessageButton from "@/components/chats/message-button";
import SalamatCount from "@/components/profile/salamat-count";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import ItemsList from "@/components/items/items-list";
import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import { getCurrentUser } from "@/lib/auth/get-user-server";
import { formatMonthYear } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CirclePlus, Package, Pencil } from "lucide-react";
import { cache } from "react";

type ProfilePageProps = { params: Promise<{ username: string }> };

/** Loads the profile once, for both the page and its title. */
const loadProfile = cache(async (rawUsername: string) =>
  (await createClient())
    .from("profiles")
    .select("*")
    // Sign-up puts the first name in it, which may have a space.
    .eq("username", decodeURIComponent(rawUsername))
    .is("deleted_at", null)
    .maybeSingle(),
);

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { data } = await loadProfile((await params).username);
  if (!data) return { title: "Page not found" };
  // The page does this with CSS.
  const name = `${data.first_name} ${data.last_name}`.replace(
    /(^|\s)\p{L}/gu,
    (start) => start.toUpperCase(),
  );
  return { title: name };
}

export default async function PublicProfile({ params }: ProfilePageProps) {
  const supabase = await createClient();
  const { data: profileData, error: profileError } = await loadProfile(
    (await params).username,
  );

  if (profileError) {
    console.error("Loading the profile failed", profileError);
    return <LoadError />;
  }
  if (!profileData) notFound();

  const user = await getCurrentUser();

  const isOwner = user?.id === profileData.id;

  const [
    { data: itemsData, error: itemsError },
    { data: claimData, error: claimError },
  ] = await Promise.all([
    supabase
      .from("items")
      .select("*,profiles(*)")
      .eq("user_id", profileData.id)
      .is("deleted_at", null)
      .order("id", { ascending: false }),
    isOwner
      ? supabase
          .from("claims")
          .select("id, items!inner(user_id)")
          .eq("status", "pending")
          .eq("items.user_id", profileData.id)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (itemsError || claimError) {
    console.error("Loading the profile failed", { itemsError, claimError });
    return <LoadError />;
  }

  const claimCount = claimData?.length ?? 0;

  return (
    <main>
      <Wrapper className="max-w-7xl py-8 md:py-12">
        {!isOwner && (
          <div className="mb-6">
            <BackButton fallback="/items" />
          </div>
        )}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center pb-10 border-b border-border/60">
          <div className="md:col-span-3 flex justify-center md:justify-start">
            <div className="size-28 md:size-40 rounded-full bg-primary/15 ring-2 ring-primary/20 flex items-center justify-center font-serif text-primary text-4xl md:text-5xl capitalize">
              {profileData.first_name?.[0]}
              {profileData.last_name?.[0]}
            </div>
          </div>
          <div className="md:col-span-9 space-y-3 text-center md:text-left">
            <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
              {isOwner ? "Your profile" : "Neighbor"}
            </p>
            <h1 className="font-serif text-4xl md:text-5xl leading-tight capitalize">
              {profileData.first_name} {profileData.last_name}
            </h1>
            <p className="text-sm text-muted-foreground">
              Member since {formatMonthYear(profileData.created_at)}
            </p>
            <SalamatCount
              ownerId={profileData.id}
              className="justify-center md:justify-start text-sm font-medium"
            />
            {profileData.bio && (
              <p className="max-w-prose whitespace-pre-line break-words text-foreground/80">
                {profileData.bio}
              </p>
            )}
            {isOwner ? (
              <Button variant="outline" asChild>
                <Link href="/profile/edit">
                  <Pencil className="h-4 w-4" />
                  Edit profile
                </Link>
              </Button>
            ) : (
              <MessageButton username={profileData.username} />
            )}
          </div>
        </section>

        {isOwner && (
          <Link href="/requests" className="block mt-8 group">
            <div className="flex justify-between items-center rounded-xl border border-primary/20 bg-primary/5 p-5 hover:bg-primary/10 transition-colors">
              <div>
                <p className="font-serif text-lg text-primary">
                  Manage claims
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Review and respond to claims on your items
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-primary">
                  {claimCount} pending
                </span>
                <ArrowUpRight
                  size={16}
                  className="text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </div>
            </div>
          </Link>
        )}

        <section className="mt-12">
          <div className="flex flex-wrap justify-between items-end gap-4 mb-8">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-primary" />
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
                  {isOwner ? "Your shelf" : "Their contributions"}
                </p>
              </div>
              <h2 className="font-serif text-3xl md:text-4xl leading-tight">
                Items shared
              </h2>
            </div>
          </div>
          {itemsData && itemsData.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 pb-10">
              <ItemsList data={itemsData} />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="h-14 w-14 rounded-full bg-secondary/60 flex items-center justify-center mb-5">
                <Package className="text-muted-foreground" size={26} />
              </div>
              <h3 className="font-serif text-2xl">
                {isOwner ? "Your shelf is empty" : "Nothing shared yet"}
              </h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                {isOwner
                  ? "Start sharing items with your community."
                  : "This neighbor hasn't shared anything just yet."}
              </p>
              {isOwner && (
                <Button className="mt-6" asChild>
                  <Link href="/upload">
                    <CirclePlus className="size-4" />
                    Post an item
                  </Link>
                </Button>
              )}
            </div>
          )}
        </section>
      </Wrapper>
    </main>
  );
}
