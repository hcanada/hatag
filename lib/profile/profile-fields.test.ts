import { describe, expect, it } from "vitest";
import { NAME_PATTERN, validateProfileFields } from "./profile-fields";

const valid = { first_name: "Ana", last_name: "Cruz", bio: "" };

describe("validateProfileFields", () => {
  it("tidies the text, and saves an empty bio as none", () => {
    expect(
      validateProfileFields({ first_name: "  Maria   Anne ", last_name: "Cruz", bio: "  " }),
    ).toEqual({
      ok: true,
      fields: { first_name: "Maria Anne", last_name: "Cruz", bio: null },
    });
  });

  it("keeps the line breaks in a bio", () => {
    expect(validateProfileFields({ ...valid, bio: " Hi!\n\nI bake. " })).toMatchObject({
      fields: { bio: "Hi!\n\nI bake." },
    });
  });

  it.each(["Niño", "Peña", "O'Brien", "Santos-Reyes", "Ma. Theresa", "Jr.", "李"])(
    "accepts the name %s, also in the sign-up form",
    (last_name) => {
      expect(validateProfileFields({ ...valid, last_name }).ok).toBe(true);
      // Browsers compile the pattern attribute like this.
      expect(new RegExp(`^(?:${NAME_PATTERN})$`, "v").test(last_name)).toBe(true);
    },
  );

  it.each(["", "   ", undefined, 5, "4ever", "<b>Ana</b>", "ana@example.com", "-", "x".repeat(51)])(
    "refuses the name %j",
    (first_name) => {
      const result = validateProfileFields({ ...valid, first_name });
      expect(result).toMatchObject({ ok: false, errors: { first_name: expect.any(String) } });
    },
  );

  it("refuses a long bio, and ignores anything else sent along", () => {
    expect(validateProfileFields({ ...valid, bio: "x".repeat(301) }).ok).toBe(false);
    expect(validateProfileFields({ ...valid, verified: true, username: "admin" })).toEqual({
      ok: true,
      fields: { first_name: "Ana", last_name: "Cruz", bio: null },
    });
  });
});
