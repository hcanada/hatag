import type { ClaimStatus } from "./item";

export type NotificationType =
  | "claim_received"
  | "claim_approved"
  | "claim_rejected"
  | "reservation_cancelled"
  | "reservation_withdrawn"
  | "item_deleted"
  | "item_available_again";

export interface Notification {
  id: number;
  type: NotificationType;
  item_title: string;
  read_at: string | null;
  created_at: string;
  claims: {
    status: ClaimStatus;
    item_id: number;
    profiles: { first_name: string; last_name: string };
    /** Null when the reader may not see the Item: a Claimant, once it is Deleted. */
    items: { id: number } | null;
  };
}

/** What the bell shows. */
export interface NotificationList {
  notifications: Notification[];
  unread: number;
}
