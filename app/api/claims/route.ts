import { userRoute, type Failure } from "@/lib/api/user-route";
import { countWaitingClaims, editNote, sendClaim } from "@/lib/claims/claims";

/** How many Claims wait for the user's decision, for the menu in the NavBar. */
export const GET = userRoute(({ supabase, user }) =>
  countWaitingClaims(supabase, user.id),
);

const isNote = (note: unknown): note is string | null | undefined =>
  note === undefined || note === null || typeof note === "string";
const badNote: Failure = { ok: false, status: 400, error: "Invalid note" };

export const POST = userRoute(async ({ req, supabase }) => {
  const { item_id, note } = await req.json();
  if (!isNote(note)) return badNote;
  const result = await sendClaim(supabase, item_id, note);
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});

/** Changes the Note of the user's own Pending Claim. */
export const PATCH = userRoute(async ({ req, supabase }) => {
  const { id, note } = await req.json();
  if (!isNote(note)) return badNote;
  const result = await editNote(supabase, id, note ?? null);
  return result.ok ? { ok: true, body: { message: "success" } } : result;
});
