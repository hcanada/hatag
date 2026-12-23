import type { SupabaseClient } from "@supabase/supabase-js";

export const MIN_PASSWORD_LENGTH = 8;
// Supabase ignores or refuses anything after 72 bytes.
const MAX_PASSWORD_BYTES = 72;

export type PasswordInput = { current: string; next: string; repeat: string };
export type PasswordErrors = Partial<PasswordInput>;

type Changed = { ok: true } | { ok: false; errors: PasswordErrors };

/** Finds what is wrong with the form, before asking Supabase. */
export function checkPasswords({
  current,
  next,
  repeat,
}: PasswordInput): PasswordErrors {
  if (!current) return { current: "Enter your current password" };
  if (next.length < MIN_PASSWORD_LENGTH) {
    return { next: `Use at least ${MIN_PASSWORD_LENGTH} characters` };
  }
  if (new TextEncoder().encode(next).length > MAX_PASSWORD_BYTES) {
    return { next: "This password is too long" };
  }
  if (next === current) {
    return { next: "Choose a password different from your current one" };
  }
  if (next !== repeat) return { repeat: "The passwords do not match" };
  return {};
}

type Auth = Pick<
  SupabaseClient["auth"],
  "signInWithPassword" | "updateUser" | "signOut"
>;

/**
 * Logs in again with the user's password, to be sure that it is them. Returns
 * what to tell them when it does not work.
 */
export async function checkCurrentPassword(
  auth: Pick<Auth, "signInWithPassword">,
  email: string,
  password: string,
): Promise<string | null> {
  if (!password) return "Enter your password";
  const { error } = await auth.signInWithPassword({ email, password });
  if (!error) return null;
  return error.code === "invalid_credentials"
    ? "This is not your current password"
    : explain(error.code);
}

/**
 * Changes the user's password, and logs them out everywhere else. Supabase
 * would accept a new password from anyone who holds an unlocked phone, so this
 * logs in with the current one first.
 *
 * Runs in the browser, so that passwords never pass through our own server.
 */
export async function changePassword(
  auth: Auth,
  email: string,
  input: PasswordInput,
): Promise<Changed> {
  const errors = checkPasswords(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const problem = await checkCurrentPassword(auth, email, input.current);
  if (problem) return { ok: false, errors: { current: problem } };

  const update = await auth.updateUser({ password: input.next });
  if (update.error) {
    return { ok: false, errors: { next: explain(update.error.code) } };
  }

  // The password is changed by now, so a failure here is not the user's.
  const others = await auth.signOut({ scope: "others" });
  if (others.error) {
    console.error("Logging out the other devices failed", others.error.code);
  }
  return { ok: true };
}

function explain(code: string | undefined): string {
  switch (code) {
    case "same_password":
      return "Choose a password different from your current one";
    case "weak_password":
      return "This password is too easy to guess. Try a longer one.";
    case "over_request_rate_limit":
      return "Too many tries. Wait a few minutes and try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}
