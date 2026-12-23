import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";

/** What to tell someone when logging in, signing up or logging out failed. */
export function loginError(error: AuthError): string {
  if (isAuthRetryableFetchError(error)) {
    return "Could not reach Hatag. Check your connection and try again.";
  }
  switch (error.code) {
    case "invalid_credentials":
      return "The email or password is not correct";
    case "over_request_rate_limit":
      return "Too many tries. Wait a few minutes and try again.";
    default:
      return error.message;
  }
}
