export type ItemStatus = "available" | "reserved" | "claimed";

export type ClaimStatus =
  | "pending"
  | "approved"
  | "completed"
  | "rejected"
  | "cancelled"
  | "withdrawn";

export interface Profile {
  id: string;
  first_name: string;
  last_name: string;
  username: string;
  verified: boolean;
  barangay: string | null;
  bio: string | null;
  city: string | null;
  created_at: string;
}

export interface Claim {
  id: number;
  item_id: number;
  user_id: string;
  status: ClaimStatus;
  /** What the Claimant wrote to the Owner. */
  note: string | null;
  note_edited_at: string | null;
  created_at: string;
  items: Item;
}

/** A Claim the user sent, from the SQL function my_claims(). */
export interface MyClaim {
  id: number;
  status: ClaimStatus;
  created_at: string;
  note: string | null;
  item_id: number;
  item_title: string;
  said_salamat: boolean;
  item_deleted: boolean;
  /** Null, like the fields below, when the Item is Deleted. */
  item_image: string | null;
  item_city: string | null;
  item_barangay: string | null;
  owner_username: string | null;
  owner_first_name: string | null;
}

export interface Item {
  id: number;
  user_id: string;
  title: string;
  description: string;
  category: string;
  images: string[];
  city: string;
  barangay: string;
  // Null on Items saved before places had codes.
  province: string | null;
  province_code: string | null;
  city_code: string | null;
  barangay_code: string | null;
  status: ItemStatus;
  created_at: Date;
  deleted_at: Date;
  profiles: Profile;
}
