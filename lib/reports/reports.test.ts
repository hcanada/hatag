import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { sendReport } from "./reports";

const BEN = "00000000-0000-0000-0000-00000000000b";

function fakeRpc(code?: string) {
  const rpc = vi.fn(async () => ({
    data: null,
    error: code ? { code, message: "internal detail" } : null,
  }));
  return { rpc, client: { rpc } as unknown as Pick<SupabaseClient, "rpc"> };
}

describe("sendReport", () => {
  it.each([
    [{ user_id: BEN, reason: "spam" }, "report_user", { p_user_id: BEN, p_reason: "spam", p_details: null }],
    [{ item_id: 7, reason: "banned", details: "a knife" }, "report_item", { p_item_id: 7, p_reason: "banned", p_details: "a knife" }],
  ])("sends %o to %s", async (body, fn, args) => {
    const { rpc, client } = fakeRpc();
    expect(await sendReport(client, body)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledExactlyOnceWith(fn, args);
  });

  it.each([{}, { user_id: "ben" }, { item_id: "7" }, { item_id: 0 }, { item_id: 1.5 }])(
    "refuses %o without calling the database",
    async (subject) => {
      const { rpc, client } = fakeRpc();
      expect(await sendReport(client, { ...subject, reason: "other" })).toMatchObject({ status: 400 });
      expect(rpc).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["HG400", 400],
    ["HG403", 403],
    ["HG404", 404],
    ["HG410", 409],
    ["HG429", 429],
  ])("maps %s to %i", async (code, status) => {
    const { client } = fakeRpc(code);
    expect(await sendReport(client, { item_id: 7, reason: "scam" })).toMatchObject({ ok: false, status });
  });
});
