import type {
  ClaimNotificationType,
  Notification,
  NotificationClaim,
} from "@/components/types/notification";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { describeNotification, markNotificationsRead } from "./notifications";

function notification(
  type: ClaimNotificationType,
  claim: Partial<NotificationClaim> = {},
): Notification {
  return {
    id: 1,
    type,
    item_title: "Wooden Chair",
    read_at: null,
    created_at: "2026-12-24T00:00:00Z",
    claims: {
      status: "pending",
      item_id: 7,
      profiles: { first_name: "Ana", last_name: "Cruz" },
      items: { id: 7 },
      ...claim,
    },
  };
}

function read(n: Notification) {
  const { parts, href } = describeNotification(n);
  return [parts.map((part) => part.text).join(""), href];
}

describe("describeNotification", () => {
  it.each([
    ["claim_received", "Ana Cruz sent a claim for your Wooden Chair", "/requests?status=pending"],
    ["claim_approved", "Your claim on Wooden Chair was approved", "/items/7"],
    ["claim_rejected", "Your claim on Wooden Chair was not chosen this time", "/my-claims"],
    ["reservation_cancelled", "Your reservation for Wooden Chair was cancelled", "/my-claims"],
    ["reservation_withdrawn", "Ana Cruz withdrew their claim on your Wooden Chair. It is available again.", "/requests?status=pending"],
    ["item_deleted", "Wooden Chair was removed by its owner", "/my-claims"],
    ["item_taken_down", "Wooden Chair was taken down by Hatag", "/my-claims"],
    ["item_available_again", "Wooden Chair is available again", "/items/7"],
  ] as const)("words %s", (type, text, href) => {
    expect(read(notification(type))).toEqual([text, href]);
  });

  it("tells the Owner about a taken down Item, without a Claim", () => {
    const { id, item_title, read_at, created_at } = notification("claim_received");
    expect(
      read({ id, item_title, read_at, created_at, type: "own_item_taken_down", claims: null }),
    ).toEqual(["Your item Wooden Chair was taken down by Hatag after a review", "/profile"]);
  });

  it("opens the tab that a received Claim is on now", () => {
    const [, href] = read(notification("claim_received", { status: "approved" }));
    expect(href).toBe("/requests?status=approved");
  });

  it.each(["claim_approved", "item_available_again"] as const)(
    "does not send %s to the page of a Deleted Item",
    (type) => {
      const [, href] = read(notification(type, { items: null }));
      expect(href).toBe("/my-claims");
    },
  );
});

describe("markNotificationsRead", () => {
  it.each([undefined, null, "7", 0, -1, 1.5, {}])(
    "refuses the ID %o without calling the database",
    async (id) => {
      const from = vi.fn();
      const client = { from } as unknown as Pick<SupabaseClient, "from">;
      expect(await markNotificationsRead(client, "me", id)).toMatchObject({
        status: 400,
      });
      expect(from).not.toHaveBeenCalled();
    },
  );
});
