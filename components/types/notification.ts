import type { ClaimStatus } from "./item";

export type ClaimNotificationType =
  | "claim_received"
  | "claim_approved"
  | "claim_rejected"
  | "reservation_cancelled"
  | "reservation_withdrawn"
  | "item_deleted"
  | "item_available_again"
  | "item_taken_down"
  | "item_received"
  | "salamat_received";

export interface NotificationClaim {
  status: ClaimStatus;
  item_id: number;
  profiles: { first_name: string; last_name: string };
  /** Null when the reader may not see the Item: a Claimant, once it is Deleted. */
  items: { id: number; profiles: { first_name: string } } | null;
}

export type Notification = {
  id: number;
  item_title: string;
  read_at: string | null;
  created_at: string;
} & (
  | { type: ClaimNotificationType; claims: NotificationClaim }
  /**
   * Not about a Claim that still exists: the first is for the Owner of the
   * Item, and the others come from someone who deleted their account.
   */
  | { type: "own_item_taken_down"; claims: null }
  | { type: "claimant_left"; claims: null }
  | { type: "owner_left"; claims: null }
);

/** What the bell shows. */
export interface NotificationList {
  notifications: Notification[];
  unread: number;
}
