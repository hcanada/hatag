// Facts shared by the privacy policy, the terms and the sign-up form. Both pages
// are plain-language drafts that a Philippine privacy lawyer has not reviewed.

/**
 * Who runs Hatag. This is enough only while it is tested with friends: before
 * going public, Philippine privacy rules ask for a real name and a contact.
 */
export const OPERATOR: { name: string; email: string | null } = {
  name: "the Hatag team",
  email: null,
};

/** Change it whenever the text of either page changes. */
export const LEGAL_UPDATED = "December 24, 2026";

export const MIN_AGE = 18;
