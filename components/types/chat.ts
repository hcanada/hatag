/** The other person in a Chat. */
export interface ChatPerson {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  /** Set when they deleted their account. The names are placeholders then. */
  deleted_at: string | null;
}

export interface Message {
  id: number;
  chat_id: number;
  sender_id: string;
  body: string;
  /** The Item it is about. Null when there is none, or it was Deleted. */
  item_id: number | null;
  item_title: string | null;
  created_at: string;
}

/** One line in the list of Chats, from the SQL function my_chats(). */
export interface ChatSummary {
  user_id: string;
  username: string;
  first_name: string;
  last_name: string;
  last_message: string;
  last_message_is_mine: boolean;
  last_message_at: string;
  unread: boolean;
}
