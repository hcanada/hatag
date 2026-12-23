import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseId, userRoute } from "./user-route";

let user: { id: string } | null;
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user } }) },
  }),
}));

const call = (route: ReturnType<typeof userRoute<{ id: string }>>) =>
  route(new Request("http://test.local"), {
    params: Promise.resolve({ id: "7" }),
  });

beforeEach(() => {
  user = { id: "u1" };
});

describe("userRoute", () => {
  it("answers 401 without running the handler when logged out", async () => {
    user = null;
    const handler = vi.fn();
    const res = await call(userRoute<{ id: string }>(handler));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Please log in" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("gives the handler the user and the params", async () => {
    const res = await call(
      userRoute<{ id: string }>(async ({ user, params }) => ({
        ok: true,
        body: { user: user.id, id: params.id },
      })),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ user: "u1", id: "7" });
  });

  it("turns a failure into an error response", async () => {
    const res = await call(
      userRoute<{ id: string }>(async () => ({
        ok: false,
        status: 409,
        error: "Too late",
      })),
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Too late" });
  });
});

describe("parseId", () => {
  it.each([["1", 1], ["42", 42]])("reads %s", (raw, id) => {
    expect(parseId(raw)).toBe(id);
  });
  it.each(["", "0", "-1", "1.5", "12abc", "1e3", " 1", "99999999999999999999"])(
    "refuses %o",
    (raw) => expect(parseId(raw)).toBeNull(),
  );
});
