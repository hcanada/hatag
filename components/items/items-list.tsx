import Image from "next/image";
import { Button } from "../ui/button";
import StatusBadge from "../ui/status-badge";
import { MapPin, Package } from "lucide-react";
import Link from "next/link";
import { Item } from "../types/item";
import SaveButton from "@/components/items/save-button";
import { getCurrentUser } from "@/lib/auth/get-user-server";
import { getDateFromNow } from "@/lib/date";
import { categoryLabel } from "@/lib/items/item-fields";
import { loadSavedIds } from "@/lib/items/saved-items";
import { createClient } from "@/lib/supabase/server";

type ItemsListProps = {
  data: Item[];
  /** An empty list then means that nothing matches, not that there is nothing. */
  isFiltered?: boolean;
};

/** Items as cards, with a heart to save each for later. */
export default async function ItemsList({ data, isFiltered }: ItemsListProps) {
  const user = await getCurrentUser();
  const saved = user
    ? await loadSavedIds(
        await createClient(),
        user.id,
        data.map(({ id }) => id),
      )
    : new Set<number>();
  return (
    <>
      {data.map((item) => {
        return (
          <div
            key={item.id}
            className="group relative flex flex-col hover:-translate-y-0.5 transition-transform duration-300"
          >
            <Link
              href={`/items/${item.id}`}
              className="flex-1 bg-card rounded-lg overflow-hidden shadow-sm group-hover:shadow-lg transition-shadow duration-300 flex flex-col"
            >
              <div className="relative h-64 md:h-72 w-full overflow-hidden bg-secondary/60">
                <Image
                  src={item.images[0]}
                  alt={item.title}
                  fill
                  sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <StatusBadge
                  status={item.status}
                  className="absolute top-3 left-3"
                />
                <span className="absolute top-3 right-3 flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium backdrop-blur-md bg-background/80 text-foreground border border-border/40 capitalize">
                  {categoryLabel(item.category)}
                </span>
              </div>
              <div className="p-5 flex flex-col gap-2 flex-1">
                <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground capitalize">
                  Shared by {item.profiles.first_name} {item.profiles.last_name}
                </p>
                <h3 className="font-serif text-xl leading-tight text-foreground">
                  {item.title}
                </h3>
                <div className="flex items-center justify-between pt-3 mt-auto border-t border-border/60 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} /> {item.barangay}, {item.city}
                  </span>
                  <span>{getDateFromNow(item.created_at)}</span>
                </div>
              </div>
            </Link>
            {/* Not inside the link: a link cannot hold a button. */}
            {item.user_id !== user?.id && (
              <SaveButton
                itemId={item.id}
                title={item.title}
                isSaved={saved.has(item.id)}
                isLoggedIn={Boolean(user)}
                // The bottom corner of the photo, which is 64 or 72 high.
                className="right-3 top-50 md:top-58"
              />
            )}
          </div>
        );
      })}
      {data.length === 0 && (
        <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
          <div className="h-14 w-14 rounded-full bg-secondary/60 flex items-center justify-center mb-5">
            <Package className="text-muted-foreground" size={26} />
          </div>
          <h3 className="font-serif text-xl">
            {isFiltered
              ? "No items match your search"
              : "Nothing here just yet"}
          </h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            {isFiltered
              ? "Try another word, category or place."
              : "Check back soon — neighbors are always sharing something new."}
          </p>
          <Button variant="outline" className="mt-6" asChild>
            <Link href={isFiltered ? "/items" : "/upload"}>
              {isFiltered ? "Clear search and filters" : "Post an item"}
            </Link>
          </Button>
        </div>
      )}
    </>
  );
}
