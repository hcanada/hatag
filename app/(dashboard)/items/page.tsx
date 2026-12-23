import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import { createClient } from "@/lib/supabase/server";
import ItemsList from "@/components/items/items-list";
import { Item } from "@/components/types/item";
import { ItemsFilter } from "@/components/items/item-filter";
import PageLinks from "@/components/items/page-links";
import { SearchParams } from "@/components/types/search-params";
import { parseId } from "@/lib/api/user-route";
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
  const { q, category, province, city } = filters;
  const page = parseId(rawPage ?? "") ?? 1;
  const start = (page - 1) * PAGE_SIZE;
  const supabase = await createClient();

  let query = supabase
    .from("items")
    .select("*,profiles(*)")
    .is("deleted_at", null)
    .eq("status", "available")
    .order("id", { ascending: false })
    // One extra shows whether there is a next page.
    .range(start, start + PAGE_SIZE);

  if (q) {
    query = query.ilike("title", `%${q}%`);
  }
  if (category) {
    query = query.eq("category", category);
  }
  // Place codes. A city is always inside the chosen province.
  if (city) {
    query = query.eq("city_code", city);
  } else if (province) {
    query = query.eq("province_code", province);
  }

  const { data, error } = await query;
  if (error) console.error("Loading the Items failed", error);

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
          {error ? (
            <LoadError />
          ) : (
            <ItemsList
              data={(data as Item[]).slice(0, PAGE_SIZE)}
              isFiltered={Object.values(filters).some(Boolean)}
            />
          )}
        </div>
        {data && (
          <PageLinks
            page={page}
            hasNext={data.length > PAGE_SIZE}
            filters={filters}
          />
        )}
      </Wrapper>
    </main>
  );
}
