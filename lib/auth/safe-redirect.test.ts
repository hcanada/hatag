import { describe, expect, it } from "vitest";
import { authPath, safeRedirect } from "./safe-redirect";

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

describe("authPath", () => {
  it("comes back to the page, with its filters", () => {
    expect(authPath("/signup", "/items?q=chair&page=2")).toBe(
      "/signup?redirect=%2Fitems%3Fq%3Dchair%26page%3D2",
    );
  });

  it.each([null, "/", "//evil.com"])("adds nothing for %j", (redirect) => {
    expect(authPath("/login", redirect)).toBe("/login");
  });
});
