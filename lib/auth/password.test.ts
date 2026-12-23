import { afterEach, describe, expect, it, vi } from "vitest";
import { changePassword, checkPasswords } from "./password";

const input = {
  current: "old example",
  next: "new example",
  repeat: "new example",
};

afterEach(() => vi.restoreAllMocks());

describe("checkPasswords", () => {
  it.each([
    [input, {}],
    [{ ...input, current: "" }, { current: expect.any(String) }],
    [{ ...input, next: "short", repeat: "short" }, { next: expect.any(String) }],
    [{ ...input, next: "ñ".repeat(37), repeat: "ñ".repeat(37) }, { next: expect.any(String) }],
    [{ ...input, next: input.current, repeat: input.current }, { next: expect.any(String) }],
    [{ ...input, repeat: "new exampel" }, { repeat: expect.any(String) }],
  ])("checks %o", (passwords, errors) => {
    expect(checkPasswords(passwords)).toEqual(errors);
  });
});

describe("changePassword", () => {
  /** Fails at one step with a Supabase error code, and notes every call. */
  function fakeAuth(failing: Record<string, string> = {}) {
    const calls: string[] = [];
    const step = (name: string) => async () => {
      calls.push(name);
      return { error: failing[name] ? { code: failing[name] } : null };
    };
    const auth = {
      signInWithPassword: step("login"),
      updateUser: step("update"),
      signOut: vi.fn(step("logout")),
    };
    return { calls, auth: auth as never, signOut: auth.signOut };
  }

  it("checks the current password, changes it, and logs out other devices", async () => {
    const { auth, calls, signOut } = fakeAuth();
    expect(await changePassword(auth, "ana@example.com", input)).toEqual({ ok: true });
    expect(calls).toEqual(["login", "update", "logout"]);
    // Never "global", which would log out this device too.
    expect(signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("changes nothing when the current password is wrong", async () => {
    const { auth, calls } = fakeAuth({ login: "invalid_credentials" });
    expect(await changePassword(auth, "ana@example.com", input)).toEqual({
      ok: false,
      errors: { current: "This is not your current password" },
    });
    expect(calls).toEqual(["login"]);
  });

  it("does not call a rate limit a wrong password", async () => {
    const { auth } = fakeAuth({ login: "over_request_rate_limit" });
    expect(await changePassword(auth, "ana@example.com", input)).toMatchObject({
      errors: { current: expect.stringContaining("Too many tries") },
    });
  });

  it.each(["same_password", "weak_password", "unexpected_failure"])(
    "shows %s at the new password, and stays logged in elsewhere",
    async (code) => {
      const { auth, calls } = fakeAuth({ update: code });
      expect(await changePassword(auth, "ana@example.com", input)).toMatchObject({
        ok: false,
        errors: { next: expect.any(String) },
      });
      expect(calls).toEqual(["login", "update"]);
    },
  );

  it("still counts as changed when the other devices stay logged in", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { auth } = fakeAuth({ logout: "unexpected_failure" });
    expect(await changePassword(auth, "ana@example.com", input)).toEqual({ ok: true });
  });

  it("does not ask Supabase about a form with mistakes", async () => {
    const { auth, calls } = fakeAuth();
    await changePassword(auth, "ana@example.com", { ...input, repeat: "" });
    expect(calls).toEqual([]);
  });
});
