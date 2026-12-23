import { callFunction, type FailureMap } from "@/lib/api/call-function";
import { isId, isUserId } from "@/lib/api/ids";
import type { Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

// Reports about a person or an Item. The checks and limits live in the SQL
// functions report_user and report_item. Reports are read in the Supabase
// dashboard, where take_down_item removes an Item.

export const MAX_REPORT_DETAILS_LENGTH = 500;

export type ReportReason = { code: string; label: string };

export const PERSON_REASONS: ReportReason[] = [
  { code: "scam", label: "Scam or asking for money" },
  { code: "harassment", label: "Harassment or threats" },
  { code: "spam", label: "Spam" },
  { code: "other", label: "Something else" },
];

export const ITEM_REASONS: ReportReason[] = [
  { code: "scam", label: "Scam or asking for money" },
  { code: "banned", label: "Banned or dangerous item" },
  { code: "misleading", label: "Wrong or misleading post" },
  { code: "other", label: "Something else" },
];

/** What a Report is about: a person, or an Item. */
export type ReportSubject = { user_id: string } | { item_id: number };

const failures: FailureMap = {
  HG400: {
    status: 400,
    error: `Choose a reason, and keep the details under ${MAX_REPORT_DETAILS_LENGTH} characters.`,
  },
  HG401: { status: 401, error: "Please log in" },
  HG403: { status: 403, error: "You can't report your own item" },
  HG410: { status: 409, error: "You already reported this item" },
  HG429: {
    status: 429,
    error: "You have sent many reports today. Try again tomorrow.",
  },
};

/** Sends a Report from a request body with a subject, a reason and details. */
export async function sendReport(
  supabase: Pick<SupabaseClient, "rpc">,
  { user_id, item_id, reason, details }: Record<string, unknown>,
): Promise<{ ok: true } | Failure> {
  const rest = {
    p_reason: typeof reason === "string" ? reason : null,
    p_details: typeof details === "string" ? details : null,
  };

  if (isUserId(user_id)) {
    const result = await callFunction(
      supabase,
      "report_user",
      { p_user_id: user_id, ...rest },
      {
        ...failures,
        HG404: { status: 404, error: "There are no messages to report" },
      },
    );
    return result.ok ? { ok: true } : result;
  }
  if (isId(item_id)) {
    const result = await callFunction(
      supabase,
      "report_item",
      { p_item_id: item_id, ...rest },
      { ...failures, HG404: { status: 404, error: "Item not found" } },
    );
    return result.ok ? { ok: true } : result;
  }
  return { ok: false, status: 400, error: "Invalid request" };
}
