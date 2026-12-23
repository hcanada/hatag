// The rules for a user's name and bio, for the forms and the route handler.

export const MAX_NAME_LENGTH = 50;
export const MAX_BIO_LENGTH = 300;

/** Letters of any language, such as ñ, and what names put between them. */
export const NAME_PATTERN = "[\\p{L}\\p{M}][\\p{L}\\p{M} .'’\\-]*";
export const NAME_HINT = "Use letters, spaces, hyphens, periods and apostrophes";
const NAME = new RegExp(`^${NAME_PATTERN}$`, "u");

export type ProfileInput = {
  first_name: string;
  last_name: string;
  bio: string;
};
export type ProfileInputErrors = Partial<ProfileInput>;

type Validated =
  | {
      ok: true;
      fields: { first_name: string; last_name: string; bio: string | null };
    }
  | { ok: false; errors: ProfileInputErrors; error: string };

/**
 * Tidies and checks what a user filled in. When something is wrong, `errors`
 * has a message for each bad field and `error` is the first.
 */
export function validateProfileFields(
  input: Record<string, unknown>,
): Validated {
  const text = (name: string) =>
    typeof input[name] === "string" ? input[name].trim() : "";
  const names = {
    first_name: text("first_name").replace(/\s+/g, " "),
    last_name: text("last_name").replace(/\s+/g, " "),
  };
  const bio = text("bio");
  const errors: ProfileInputErrors = {};

  for (const name of ["first_name", "last_name"] as const) {
    const label = name === "first_name" ? "First name" : "Last name";
    if (!names[name]) errors[name] = `${label} is required`;
    else if (names[name].length > MAX_NAME_LENGTH) {
      errors[name] = `${label} can have up to ${MAX_NAME_LENGTH} characters`;
    } else if (!NAME.test(names[name])) {
      errors[name] = NAME_HINT;
    }
  }
  if (bio.length > MAX_BIO_LENGTH) {
    errors.bio = `Your bio can have up to ${MAX_BIO_LENGTH} characters`;
  }

  const [error] = Object.values(errors);
  if (error) return { ok: false, errors, error };
  return { ok: true, fields: { ...names, bio: bio || null } };
}
