import { callFunction, type FailureMap } from "@/lib/api/call-function";
import type { Failure } from "@/lib/api/user-route";
import { removeAllImages } from "@/lib/items/item-images";
import type { SupabaseClient } from "@supabase/supabase-js";

const failures: FailureMap = {
  HG401: { status: 401, error: "Please log in" },
  HG428: { status: 403, error: "Enter your password again" },
};

/**
 * Deletes the user's photos and account. The SQL function does the rest, and
 * refuses unless the user entered their password in the last 5 minutes.
 *
 * The photos go first: once the account is gone, nobody could find them again.
 * When that fails, the account stays, so that the user can try again.
 */
export async function deleteAccount(
  supabase: Pick<SupabaseClient, "rpc" | "storage">,
  userId: string,
): Promise<{ ok: true } | Failure> {
  if (!(await removeAllImages(supabase, userId))) {
    return {
      ok: false,
      status: 500,
      error: "Your account was not deleted. Please try again.",
    };
  }
  const result = await callFunction(supabase, "delete_account", {}, failures);
  return result.ok ? { ok: true } : result;
}
