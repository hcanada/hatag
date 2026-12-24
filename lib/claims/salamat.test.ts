import { describe, expect, it, vi } from "vitest";
import { countSalamats, salamatText } from "./salamat";

describe("salamatText", () => {
  it.each([
    [null, null],
    // "0" would make new Owners look bad.
    [0, null],
    [1, "1 neighbor said salamat"],
    [8, "8 neighbors said salamat"],
  ])("for %s", (count, text) => {
    expect(salamatText(count)).toBe(text);
  });
});

describe("countSalamats", () => {
  it("asks for one Owner", async () => {
    const rpc = vi.fn(async () => ({ data: 3, error: null }));
    expect(await countSalamats({ rpc } as never, "maria")).toBe(3);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("count_salamats", {
      p_owner_id: "maria",
    });
  });

  it("is null after a failure, not zero", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    const rpc = async () => ({ data: null, error: { message: "down" } });
    expect(await countSalamats({ rpc } as never, "maria")).toBeNull();
  });
});
