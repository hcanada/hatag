import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteAccount } from "./delete-account";

afterEach(() => vi.restoreAllMocks());

/** Notes every call. `files` are the names in the user's folder. */
function fakeClient(
  files: string[],
  { removeError = null as object | null, rpcCode = "" } = {},
) {
  const calls: string[] = [];
  const bucket = {
    list: async (folder: string, { limit }: { limit: number }) => {
      calls.push(`list ${folder}`);
      return { data: files.slice(0, limit).map((name) => ({ name })), error: null };
    },
    remove: async (paths: string[]) => {
      calls.push(`remove ${paths.length}`);
      if (!removeError) files.splice(0, paths.length);
      return { data: removeError ? null : paths, error: removeError };
    },
  };
  const client = {
    storage: { from: () => bucket },
    rpc: async (name: string) => {
      calls.push(name);
      return { data: null, error: rpcCode ? { code: rpcCode } : null };
    },
  };
  return { calls, client: client as never };
}

describe("deleteAccount", () => {
  it("removes every photo before the account", async () => {
    const { client, calls } = fakeClient(Array.from({ length: 150 }, (_, i) => `${i}.jpg`));
    expect(await deleteAccount(client, "ana")).toEqual({ ok: true });
    expect(calls).toEqual([
      "list ana", "remove 100", "list ana", "remove 50", "list ana", "delete_account",
    ]);
  });

  it("works without photos", async () => {
    const { client, calls } = fakeClient([]);
    expect(await deleteAccount(client, "ana")).toEqual({ ok: true });
    expect(calls).toEqual(["list ana", "delete_account"]);
  });

  it("keeps the account when the photos cannot be removed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { client, calls } = fakeClient(["a.jpg"], { removeError: { message: "down" } });
    expect(await deleteAccount(client, "ana")).toMatchObject({ ok: false, status: 500 });
    expect(calls).not.toContain("delete_account");
  });

  it("asks for the password again when it was entered too long ago", async () => {
    const { client } = fakeClient([], { rpcCode: "HG428" });
    expect(await deleteAccount(client, "ana")).toMatchObject({ ok: false, status: 403 });
  });
});
