import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * How many people said salamat to someone, never who: that would show who
 * received an Item. Null when it could not be loaded.
 */
export async function countSalamats(
  supabase: Pick<SupabaseClient, "rpc">,
  ownerId: string,
): Promise<number | null> {
  const { data, error } = await supabase.rpc("count_salamats", {
    p_owner_id: ownerId,
  });
  if (error) {
    console.error("Counting the Salamats failed", error);
    return null;
  }
  return data;
}

/** What everyone reads about an Owner. Null when there is nothing to say yet. */
export function salamatText(count: number | null): string | null {
  if (!count) return null;
  return `${count} ${count === 1 ? "neighbor" : "neighbors"} said salamat`;
}
