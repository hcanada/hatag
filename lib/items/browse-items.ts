import type { Item } from "@/components/types/item";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ItemFilters = {
  /** Words to look for in the title and the description. */
  q?: string;
  category?: string;
  /** Place codes. A city is always inside the chosen province. */
  province?: string;
  city?: string;
};

type Db = Pick<SupabaseClient, "from" | "rpc">;

/** The columns to filter by. A city says more than its province. */
function conditions({ category, province, city }: ItemFilters) {
  return Object.entries({
    category,
    city_code: city,
    province_code: city ? undefined : province,
  }).filter((entry): entry is [string, string] => Boolean(entry[1]));
}

/**
 * Loads `count` Available Items, starting at `start`: the newest first, and
 * with a search, those with the words in their title before the others.
 * Null after a failure.
 */
export async function browseItems(
  supabase: Db,
  filters: ItemFilters,
  start: number,
  count: number,
): Promise<Item[] | null> {
  const end = start + count - 1;
  if (filters.q?.trim()) {
    return searchItems(supabase, filters.q, filters, start, end);
  }

  let query = supabase
    .from("items")
    .select("*,profiles(*)")
    .is("deleted_at", null)
    .eq("status", "available");
  for (const [column, value] of conditions(filters)) {
    query = query.eq(column, value);
  }
  const { data, error } = await query
    .order("id", { ascending: false })
    .range(start, end);
  if (error) {
    console.error("Loading the Items failed", error);
    return null;
  }
  return data;
}

async function searchItems(
  supabase: Db,
  q: string,
  filters: ItemFilters,
  start: number,
  end: number,
): Promise<Item[] | null> {
  let search = supabase.rpc("search_items", { p_query: q });
  for (const [column, value] of conditions(filters)) {
    search = search.eq(column, value);
  }
  const found = await search
    .order("in_title", { ascending: false })
    .order("id", { ascending: false })
    .range(start, end);
  if (found.error) {
    console.error("Searching the Items failed", found.error);
    return null;
  }

  const ids: number[] = found.data.map(({ id }: { id: number }) => id);
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("items")
    .select("*,profiles(*)")
    .in("id", ids)
    .is("deleted_at", null);
  if (error) {
    console.error("Loading the Items found failed", error);
    return null;
  }
  // The database returns them in any order.
  return data.toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}
