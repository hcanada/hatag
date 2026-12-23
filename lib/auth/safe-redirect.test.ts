import { describe, expect, it } from "vitest";
import { safeRedirect } from "./safe-redirect";

describe("safeRedirect", () => {
  it.each([
    "/",
    "/upload",
    "/items/7/edit",
    "/requests?status=approved",
    "/messages/ana%20cruz1f?item=7",
  ])("keeps %s", (path) => {
    expect(safeRedirect(path)).toBe(path);
  });

  it.each([
    null,
    "",
    "upload",
    "https://evil.com",
    "javascript:alert(1)",
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "/..//evil.com",
    "/.//evil.com",
    "//",
  ])("goes home instead of %j", (redirect) => {
    expect(safeRedirect(redirect)).toBe("/");
  });
});
