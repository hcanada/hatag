import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

/** What the modules behind the routes return when they refuse something. */
export type Failure = { ok: false; status: number; error: string };

type Context<P> = {
  req: Request;
  params: P;
  supabase: SupabaseClient;
  user: User;
};

/**
 * Wraps a route handler that needs a logged-in user. Answers 401 for everyone
 * else, and turns a Failure into an `{ error }` response with its status.
 */
export function userRoute<P = unknown>(
  handler: (context: Context<P>) => Promise<Failure | { ok: true; body: object }>,
) {
  return async (req: Request, { params }: { params: Promise<P> }) => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in" }, { status: 401 });
    }

    const result = await handler({ req, params: await params, supabase, user });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }
    return NextResponse.json(result.body);
  };
}

/** Reads an ID from a URL. Returns null unless it is a positive whole number. */
export function parseId(raw: string): number | null {
  const id = /^[1-9]\d*$/.test(raw) ? Number(raw) : NaN;
  return Number.isSafeInteger(id) ? id : null;
}
