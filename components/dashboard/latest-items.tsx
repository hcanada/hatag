import ItemsList from "@/components/items/items-list";
import LoadError from "@/components/layout/load-error";
import type { Item } from "@/components/types/item";
import { createClient } from "@/lib/supabase/server";

/** The newest Available Items, as cards. */
export default async function LatestItems({ count }: { count: number }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select("*,profiles(*)")
    .order("id", { ascending: false })
    .is("deleted_at", null)
    .eq("status", "available")
    .limit(count);
  if (error) console.error("Loading the latest Items failed", error);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 text-pretty">
      {error ? <LoadError /> : <ItemsList data={data as Item[]} />}
    </div>
  );
}
