import type {
  Notification,
  NotificationList,
} from "@/components/types/notification";
import type { Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

// Reads notifications and words them. The SQL status functions create them, in
// the same transaction as the change they report (ADR 0001).

type Db = Pick<SupabaseClient, "from">;

const SHOWN = 20;

const loadFailed: Failure = {
  ok: false,
  status: 500,
  error: "Could not load your notifications",
};

/** The user's latest notifications, and how many of all of them are unread. */
export async function loadNotifications(
  supabase: Db,
  userId: string,
): Promise<{ ok: true; body: NotificationList } | Failure> {
  const [list, unread] = await Promise.all([
    supabase
      .from("notifications")
      .select(
        "id,type,item_title,read_at,created_at,claims(status,item_id,profiles(first_name,last_name),items(id,profiles(first_name)))",
      )
      .eq("user_id", userId)
      .order("id", { ascending: false })
      .limit(SHOWN)
      .overrideTypes<Notification[], { merge: false }>(),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null),
  ]);

  if (list.error || unread.error) {
    console.error("Loading notifications failed", list.error ?? unread.error);
    return loadFailed;
  }
  return {
    ok: true,
    body: { notifications: list.data, unread: unread.count ?? 0 },
  };
}

/**
 * Marks the user's notifications as read, up to the newest one they were
 * shown. Anything that arrived after that stays unread.
 */
export async function markNotificationsRead(
  supabase: Db,
  userId: string,
  newestId: unknown,
): Promise<{ ok: true } | Failure> {
  if (
    typeof newestId !== "number" ||
    !Number.isSafeInteger(newestId) ||
    newestId <= 0
  ) {
    return { ok: false, status: 400, error: "Invalid ID" };
  }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .lte("id", newestId)
    .is("read_at", null);
  if (error) {
    console.error("Marking notifications as read failed", error);
    return { ok: false, status: 500, error: "Something went wrong" };
  }
  return { ok: true };
}

export type NotificationText = {
  /** The sentence in order; the `strong` parts are names and titles. */
  parts: { text: string; strong?: boolean }[];
  href: string;
};

/** What a notification says, and the page it opens. */
export function describeNotification(
  notification: Notification,
): NotificationText {
  const title = { text: notification.item_title, strong: true };
  if (notification.type === "own_item_taken_down") {
    return {
      parts: [
        { text: "Your item " },
        title,
        { text: " was taken down by Hatag after a review" },
      ],
      href: "/profile",
    };
  }
  if (notification.type === "claimant_left") {
    return {
      parts: [
        { text: "The person your " },
        title,
        {
          text: " was reserved for deleted their account. It is available again.",
        },
      ],
      href: "/profile",
    };
  }
  if (notification.type === "owner_left") {
    return {
      parts: [title, { text: " is gone, because its owner left Hatag" }],
      href: "/my-claims",
    };
  }

  const { type, claims: claim } = notification;
  // A Deleted Item has no page.
  const itemPage = claim.items ? `/items/${claim.items.id}` : "/my-claims";

  switch (type) {
    case "claim_received": {
      const { first_name, last_name } = claim.profiles;
      return {
        parts: [
          { text: `${first_name} ${last_name}`, strong: true },
          { text: " sent a claim for your " },
          title,
        ],
        // The tab the Claim is on now, which may no longer be Pending.
        href: `/requests?status=${claim.status}`,
      };
    }
    case "claim_approved":
      return {
        parts: [{ text: "Your claim on " }, title, { text: " was approved. Message the owner to arrange the pickup." }],
        href: itemPage,
      };
    case "claim_rejected":
      // The same words whether the Owner rejected this Claim or approved
      // another one.
      return {
        parts: [
          { text: "Your claim on " },
          title,
          { text: " was not chosen this time" },
        ],
        href: "/my-claims",
      };
    case "reservation_cancelled":
      return {
        parts: [
          { text: "Your reservation for " },
          title,
          { text: " was cancelled" },
        ],
        href: "/my-claims",
      };
    case "reservation_withdrawn": {
      const { first_name, last_name } = claim.profiles;
      return {
        parts: [
          { text: `${first_name} ${last_name}`, strong: true },
          { text: " withdrew their claim on your " },
          title,
          { text: ". It is available again." },
        ],
        href: `/requests?status=${claim.status}`,
      };
    }
    case "item_deleted":
      return {
        parts: [title, { text: " was removed by its owner" }],
        href: "/my-claims",
      };
    case "item_taken_down":
      return {
        parts: [title, { text: " was taken down by Hatag" }],
        href: "/my-claims",
      };
    case "item_available_again":
      return {
        parts: [title, { text: " is available again" }],
        href: itemPage,
      };
    case "item_received":
      return {
        parts: [
          { text: "You received " },
          title,
          {
            text: `. Say salamat to ${claim.items?.profiles.first_name ?? "its owner"}?`,
          },
        ],
        href: itemPage,
      };
    case "salamat_received": {
      const { first_name, last_name } = claim.profiles;
      return {
        parts: [
          { text: `${first_name} ${last_name}`, strong: true },
          { text: " said salamat for your " },
          title,
        ],
        href: "/profile",
      };
    }
    default:
      // The database can be ahead of the version that is open in the browser.
      console.error("Unknown notification", type satisfies never);
      return { parts: [title, { text: " has news" }], href: itemPage };
  }
}
