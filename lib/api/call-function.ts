import type { Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

/** What to answer for each `HG4xx` code a SQL function can raise. */
export type FailureMap = Record<string, { status: number; error: string }>;

/** Calls a SQL function, and turns its error codes into a Failure. */
export async function callFunction(
  supabase: Pick<SupabaseClient, "rpc">,
  fn: string,
  args: Record<string, unknown>,
  failures: FailureMap,
) {
  const { data, error } = await supabase.rpc(fn, args);
  if (!error) return { ok: true as const, data };

  const failure = failures[error.code];
  if (failure) return { ok: false, ...failure } satisfies Failure;

  console.error(`${fn} failed`, error);
  return {
    ok: false,
    status: 500,
    error: "Something went wrong",
  } satisfies Failure;
}
