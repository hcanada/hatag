import type { Message } from "@/components/types/chat";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  chatPath,
  markChatRead,
  mergeMessages,
  reportUser,
  sendMessage,
  setBlocked,
} from "./chats";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BEN = "00000000-0000-0000-0000-00000000000b";

function fakeRpc(code?: string) {
  const rpc = vi.fn(async () => ({
    data: { id: 1 },
    error: code ? { code, message: "internal detail" } : null,
  }));
  return { rpc, client: { rpc } as unknown as Pick<SupabaseClient, "rpc"> };
}

const message = (id: number, item_id: number | null = null): Message => ({
  id,
  chat_id: 1,
  sender_id: ANA,
  body: `message ${id}`,
  item_id,
  item_title: null,
  created_at: "2026-12-24T00:00:00Z",
});

describe("chatPath", () => {
  it("handles names with spaces, and the Item it is about", () => {
    expect(chatPath("ana cruz1f")).toBe("/messages/ana%20cruz1f");
    expect(chatPath("ana", 7)).toBe("/messages/ana?item=7");
  });
});

describe("mergeMessages", () => {
  it("shows each Message once, in order", () => {
    const merged = mergeMessages([message(1), message(2)], [message(3), message(2)]);
    expect(merged.map(({ id }) => id)).toEqual([1, 2, 3]);
  });

  it("prefers the loaded copy, which knows about a Deleted Item", () => {
    expect(mergeMessages([message(1, null)], [message(1, 7)])).toEqual([
      message(1, null),
    ]);
  });
});

describe("sendMessage", () => {
  it("passes on the Item, and leaves out one that is not an ID", async () => {
    const { rpc, client } = fakeRpc();
    await sendMessage(client, { to: BEN, body: "hi", itemId: 7 });
    await sendMessage(client, { to: BEN, body: "hi", itemId: "7" });
    expect(rpc.mock.calls).toEqual([
      ["send_message", { p_to: BEN, p_body: "hi", p_item_id: 7 }],
      ["send_message", { p_to: BEN, p_body: "hi", p_item_id: null }],
    ]);
  });

  it.each([
    [{ to: "ben", body: "hi" }, 404],
    [{ to: undefined, body: "hi" }, 404],
    [{ to: BEN, body: undefined }, 400],
    [{ to: BEN, body: { text: "hi" } }, 400],
  ])("refuses %o without calling the database", async (input, status) => {
    const { rpc, client } = fakeRpc();
    expect(await sendMessage(client, input)).toMatchObject({ status });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["HG400", 400],
    ["HG423", 403],
    ["HG429", 429],
    ["HG430", 429],
  ])("maps %s to %i", async (code, status) => {
    const { client } = fakeRpc(code);
    const result = await sendMessage(client, { to: BEN, body: "hi" });
    expect(result).toMatchObject({ ok: false, status });
  });
});

describe("the other calls", () => {
  it("refuse bad IDs without calling the database", async () => {
    const { rpc, client } = fakeRpc();
    const from = vi.fn();
    const db = { from } as unknown as Pick<SupabaseClient, "from">;
    expect(await markChatRead(client, BEN, "1")).toMatchObject({ status: 400 });
    expect(await markChatRead(client, "ben", 1)).toMatchObject({ status: 400 });
    expect(await reportUser(client, { userId: 5, reason: "spam" })).toMatchObject({ status: 404 });
    expect(await setBlocked(db, ANA, ANA, true)).toMatchObject({ status: 400 });
    expect(await setBlocked(db, ANA, BEN, "yes")).toMatchObject({ status: 400 });
    expect(rpc).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it("treats blocking someone twice as done", async () => {
    const insert = async () => ({ error: { code: "23505" } });
    const db = { from: () => ({ insert }) } as unknown as Pick<SupabaseClient, "from">;
    expect(await setBlocked(db, ANA, BEN, true)).toEqual({ ok: true });
  });
});
