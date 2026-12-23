import {
  approveClaim,
  cancelReservation,
  markItemClaimed,
  rejectClaim,
} from "@/lib/claims/claims";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

const actions = new Map([
  ["approved", approveClaim],
  ["rejected", rejectClaim],
  ["claimed", markItemClaimed],
  ["cancel", cancelReservation],
]);

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Please log in" }, { status: 401 });
  }

  const { id, action } = await req.json();
  const change = actions.get(action);
  if (!change) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const result = await change(supabase, id);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }
  return NextResponse.json({ message: "success", action });
}
