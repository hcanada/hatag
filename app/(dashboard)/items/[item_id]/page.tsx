import MessageButton from "@/components/chats/message-button";
import CarouselPhoto from "@/components/items/carousel-items";
import ShareButton from "@/components/items/share-button";
import ItemActions from "@/components/items/item-actions";
import SaveButton from "@/components/items/save-button";
import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import SalamatCount from "@/components/profile/salamat-count";
import ReportItemButton from "@/components/reports/report-item-button";
import BackButton from "@/components/ui/back-button";
import SafetyReminder from "@/components/ui/safety-reminder";
import StatusBadge from "@/components/ui/status-badge";
import { getCurrentUser } from "@/lib/auth/get-user-server";
import { formatMonthYear, getDateFromNow } from "@/lib/date";
import { categoryLabel } from "@/lib/items/item-fields";
import { itemPreview } from "@/lib/items/item-preview";
import { loadItemView } from "@/lib/items/item-view";
import { loadItem } from "@/lib/items/load-item";
import { loadSavedIds } from "@/lib/items/saved-items";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { MapPin, Calendar } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

type ItemPageProps = { params: Promise<{ item_id: string }> };

/** Loads the Item once, for both the page and its metadata. */
const load = cache(async (id: string) => loadItem(await createClient(), id));

/** The card that other apps show for a link to this Item. */
export async function generateMetadata({
  params,
}: ItemPageProps): Promise<Metadata> {
  const { item_id } = await params;
  const loaded = await load(item_id);
  if (!loaded.ok) return { title: "Item not found" };

  const { title, description } = itemPreview(loaded.item);
  return {
    title,
    description,
    openGraph: {
      siteName: "Hatag",
      type: "website",
      title,
      description,
      url: `/items/${item_id}`,
      images: loaded.item.images.slice(0, 1),
    },
  };
}

export default async function ItemPage({ params }: ItemPageProps) {
  const loaded = await load((await params).item_id);
  if (!loaded.ok) {
    if (loaded.status === 500) return <LoadError />;
    notFound();
  }

  const data = loaded.item;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const [view, saved] = await Promise.all([
    loadItemView(supabase, data, user?.id ?? null),
    user ? loadSavedIds(supabase, user.id, [data.id]) : new Set<number>(),
  ]);

  return (
    <main>
      <Wrapper className="max-w-7xl py-8 md:py-12">
        <div className="mb-4">
          <BackButton fallback="/items" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="relative lg:col-span-7 h-72 sm:h-96 lg:h-[36rem]">
            <CarouselPhoto images={data.images} title={data.title} />
            {user?.id !== data.user_id && (
              <SaveButton
                itemId={data.id}
                title={data.title}
                isSaved={saved.has(data.id)}
                isLoggedIn={user !== null}
                className="right-3 top-3"
              />
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground font-medium capitalize">
                {categoryLabel(data.category)}
              </span>
              <span className="h-px flex-1 bg-border" />
              <StatusBadge status={data.status} />
            </div>

            <h1 className="font-serif text-4xl md:text-5xl leading-[1.1] tracking-tight">
              {data.title}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={14} />
                {[data.barangay, data.city, data.province]
                  .filter(Boolean)
                  .join(", ")}
              </span>
              <span className="h-1 w-1 rounded-full bg-muted-foreground/40" />
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={14} />
                Posted {getDateFromNow(data.created_at)}
              </span>
            </div>

            <div className="mt-8">
              <h2 className="font-sans text-[10px] uppercase tracking-[0.25em] text-muted-foreground font-medium mb-3">
                About this item
              </h2>
              <p className="text-sm leading-relaxed text-foreground/80 whitespace-pre-line">
                {data.description}
              </p>
            </div>

            <div
              className={cn(
                "mt-8",
                // On a phone, the button is always in sight, above the BottomBar.
                (view.state === "can-claim" || view.state === "anonymous") &&
                  "max-lg:sticky max-lg:bottom-0 max-md:bottom-16 max-lg:z-30 max-lg:-mx-6 max-lg:border-t max-lg:border-border/60 max-lg:bg-background/95 max-lg:px-6 max-lg:py-3 max-lg:backdrop-blur-md",
              )}
            >
              <ItemActions
                itemId={data.id}
                ownerName={data.profiles.first_name}
                view={view}
              />
            </div>

            <Link
              href={`/u/${data.profiles.username}`}
              className="group mt-8 rounded-xl bg-secondary/50 hover:bg-secondary p-5 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground font-medium mb-3">
                Shared by
              </p>
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-primary/15 ring-1 ring-primary/20 flex items-center justify-center font-serif text-primary text-lg capitalize">
                  {data.profiles.first_name?.[0]}
                  {data.profiles.last_name?.[0]}
                </div>
                <div>
                  <p className="font-serif text-lg capitalize text-foreground">
                    {data.profiles.first_name} {data.profiles.last_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Member since {formatMonthYear(data.profiles.created_at)}
                  </p>
                  <SalamatCount
                    ownerId={data.user_id}
                    className="mt-1 text-xs"
                  />
                </div>
              </div>
            </Link>

            {user?.id !== data.user_id && (
              <MessageButton
                username={data.profiles.username}
                itemId={data.id}
                className="mt-3"
              />
            )}

            <SafetyReminder />

            {data.status !== "claimed" && (
              <div className="mt-3">
                <ShareButton itemId={data.id} title={data.title} />
              </div>
            )}
            {user?.id !== data.user_id && (
              <div className="mt-3 text-center">
                <ReportItemButton itemId={data.id} isLoggedIn={user !== null} />
              </div>
            )}
          </div>
        </div>
      </Wrapper>
    </main>
  );
}
