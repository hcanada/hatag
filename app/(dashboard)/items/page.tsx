import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import { createClient } from "@/lib/supabase/server";
import ItemsList from "@/components/items/items-list";
import { Item } from "@/components/types/item";
import { ItemsFilter } from "@/components/items/item-filter";
import { SearchParams } from "@/components/types/search-params";

export default async function Items({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { q, category, province, city } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("items")
    .select("*,profiles(*)")
    .is("deleted_at", null)
    .order("id", { ascending: false });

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
          <ItemsFilter />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pb-10">
          {error ? <LoadError /> : <ItemsList data={data as Item[]} />}
        </div>
      </Wrapper>
    </main>
  );
}
