import { afterEach, describe, expect, it, vi } from "vitest";
import { send } from "./send";

afterEach(() => vi.unstubAllGlobals());

function fakeFetch(answer: () => Promise<Response>) {
  const fetch = vi.fn(answer);
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("send", () => {
  it("sends JSON and returns the answer", async () => {
    const fetch = fakeFetch(async () => Response.json({ id: 7 }));
    expect(await send("POST", "/api/claims", { item_id: 1 })).toEqual({
      ok: true,
      data: { id: 7 },
    });
    expect(fetch).toHaveBeenCalledWith("/api/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"item_id":1}',
    });
  });

  it("leaves the content type of photos to the browser", async () => {
    const fetch = fakeFetch(async () => Response.json({}));
    const form = new FormData();
    await send("POST", "/api/upload-item", form);
    expect(fetch).toHaveBeenCalledWith("/api/upload-item", {
      method: "POST",
      headers: undefined,
      body: form,
    });
  });

  it("returns the message of a refusal", async () => {
    fakeFetch(async () => Response.json({ error: "Item not found" }, { status: 404 }));
    expect(await send("POST", "/api/claims", {})).toEqual({
      ok: false,
      error: "Item not found",
    });
  });

  it.each([
    ["the connection is lost", async () => { throw new TypeError("Failed to fetch"); }],
    ["the answer is cut off", async () => new Response("{")],
  ])("does not throw when %s", async (_, answer) => {
    fakeFetch(answer as () => Promise<Response>);
    expect(await send("DELETE", "/api/account")).toMatchObject({
      ok: false,
      error: expect.stringContaining("connection"),
    });
  });
});
