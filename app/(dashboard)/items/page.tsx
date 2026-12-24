import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import { createClient } from "@/lib/supabase/server";
import ItemsList from "@/components/items/items-list";
import { ItemsFilter } from "@/components/items/item-filter";
import PageLinks from "@/components/items/page-links";
import { SearchParams } from "@/components/types/search-params";
import { parseId } from "@/lib/api/user-route";
import { browseItems } from "@/lib/items/browse-items";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Browse free items" };

// Fills whole rows of 2 and of 3.
const PAGE_SIZE = 24;

export default async function Items({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { page: rawPage, ...filters } = await searchParams;
  const page = parseId(rawPage ?? "") ?? 1;
  const items = await browseItems(
    await createClient(),
    filters,
    (page - 1) * PAGE_SIZE,
    // One extra shows whether there is a next page.
    PAGE_SIZE + 1,
  );

  return (
    <main>
      <Wrapper className="max-w-7xl py-12 md:py-16">
        <div className="flex items-end justify-between gap-6 mb-10 flex-wrap">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-primary" />
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
                Today&apos;s shelf
              </p>
            </div>
            <h1 className="font-serif text-4xl md:text-5xl leading-tight">
              On offer right now
            </h1>
          </div>
          {/* Starts over when a link changes the filters, such as "Browse". */}
          <ItemsFilter key={JSON.stringify(filters)} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pb-10">
          {items ? (
            <ItemsList
              data={items.slice(0, PAGE_SIZE)}
              isFiltered={Object.values(filters).some(Boolean)}
            />
          ) : (
            <LoadError />
          )}
        </div>
        {items && (
          <PageLinks
            page={page}
            hasNext={items.length > PAGE_SIZE}
            filters={filters}
          />
        )}
      </Wrapper>
    </main>
  );
}
