import type { ChatPerson, ChatSummary, Message } from "@/components/types/chat";
import { callFunction, type FailureMap } from "@/lib/api/call-function";
import type { Failure } from "@/lib/api/user-route";
import type { SupabaseClient } from "@supabase/supabase-js";

// Chats, Messages, Blocks and Reports. The permission checks and limits live in
// the SQL functions (supabase/migrations/20261224200000_chat.sql).

export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_REPORT_DETAILS_LENGTH = 500;

export const REPORT_REASONS = [
  { code: "scam", label: "Scam or asking for money" },
  { code: "harassment", label: "Harassment or threats" },
  { code: "spam", label: "Spam" },
  { code: "other", label: "Something else" },
];

/** The page of the Chat with someone, optionally about an Item. */
export function chatPath(username: string, itemId?: number) {
  const path = `/messages/${encodeURIComponent(username)}`;
  return itemId === undefined ? path : `${path}?item=${itemId}`;
}

const failures: FailureMap = {
  HG400: {
    status: 400,
    error: `Write a message of up to ${MAX_MESSAGE_LENGTH} characters.`,
  },
  HG401: { status: 401, error: "Please log in" },
  HG403: { status: 403, error: "You can't message yourself" },
  HG404: { status: 404, error: "Person not found" },
  // The same words for both of them, so nobody is told who blocked whom.
  HG423: { status: 403, error: "You can't message this person" },
  HG429: {
    status: 429,
    error: "You are sending messages too fast. Wait a minute and try again.",
  },
  HG430: {
    status: 429,
    error: "You have started many new chats today. Try again tomorrow.",
  },
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isUserId = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);
const isId = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

const notFound: Failure = { ok: false, status: 404, error: "Person not found" };
const invalid: Failure = { ok: false, status: 400, error: "Invalid request" };
const failed: Failure = {
  ok: false,
  status: 500,
  error: "Something went wrong",
};

type Rpc = Pick<SupabaseClient, "rpc">;
type Db = Pick<SupabaseClient, "from">;

export async function sendMessage(
  supabase: Rpc,
  { to, body, itemId }: { to: unknown; body: unknown; itemId?: unknown },
): Promise<{ ok: true; message: Message } | Failure> {
  if (!isUserId(to)) return notFound;
  if (typeof body !== "string") return invalid;

  const result = await callFunction(
    supabase,
    "send_message",
    // An Item that does not fit is left out; the text still goes through.
    { p_to: to, p_body: body, p_item_id: isId(itemId) ? itemId : null },
    failures,
  );
  return result.ok ? { ok: true, message: result.data as Message } : result;
}

export async function markChatRead(
  supabase: Rpc,
  withId: unknown,
  newestId: unknown,
): Promise<{ ok: true } | Failure> {
  if (!isUserId(withId) || !isId(newestId)) return invalid;
  const result = await callFunction(
    supabase,
    "mark_chat_read",
    { p_with: withId, p_newest_id: newestId },
    failures,
  );
  return result.ok ? { ok: true } : result;
}

/** How many Chats have a Message the user has not seen. */
export async function countUnreadChats(
  supabase: Rpc,
): Promise<{ ok: true; body: { unread: number } } | Failure> {
  const { count, error } = await supabase
    .rpc("my_chats", {}, { count: "exact", head: true })
    .eq("unread", true);
  if (error) {
    console.error("Counting unread Chats failed", error);
    return failed;
  }
  return { ok: true, body: { unread: count ?? 0 } };
}

/** The user's Chats, the latest first. Null when loading them failed. */
export async function loadChats(supabase: Rpc): Promise<ChatSummary[] | null> {
  const { data, error } = await supabase
    .rpc("my_chats")
    .order("last_message_at", { ascending: false });
  if (error) console.error("Loading the Chats failed", error);
  return data;
}

type LoadedChat = {
  ok: true;
  other: ChatPerson;
  /** Oldest first. Empty when they never wrote to each other. */
  messages: Message[];
  hasEarlier: boolean;
  /** The user blocked the other person. The reverse is not shown anywhere. */
  isBlocked: boolean;
};

/** The Chat with someone, with its latest `count` Messages. */
export async function loadChat(
  supabase: Db,
  myId: string,
  username: string,
  count: number,
): Promise<LoadedChat | Failure> {
  const { data: other, error: otherError } = await supabase
    .from("profiles")
    .select("id,username,first_name,last_name")
    .eq("username", username)
    .maybeSingle();
  if (otherError) {
    console.error("Loading the other person failed", otherError);
    return failed;
  }
  if (!other || other.id === myId) return notFound;

  // Chats store the pair in this order.
  const [low, high] = [myId, other.id].sort();
  const [messages, block] = await Promise.all([
    supabase
      .from("messages")
      .select(
        "id,chat_id,sender_id,body,item_title,created_at,items(id,deleted_at),chats!inner(user_low,user_high)",
      )
      .eq("chats.user_low", low)
      .eq("chats.user_high", high)
      .order("id", { ascending: false })
      // One extra shows whether there are earlier ones.
      .limit(count + 1)
      .overrideTypes<LoadedMessage[], { merge: false }>(),
    supabase
      .from("blocks")
      .select("blocked_id")
      .eq("blocker_id", myId)
      .eq("blocked_id", other.id)
      .maybeSingle(),
  ]);
  if (messages.error || block.error) {
    console.error("Loading the Chat failed", messages.error ?? block.error);
    return failed;
  }

  return {
    ok: true,
    other,
    messages: messages.data
      .slice(0, count)
      .reverse()
      .map((message) => ({
        id: message.id,
        chat_id: message.chat_id,
        sender_id: message.sender_id,
        body: message.body,
        // Owners can still read their Deleted Items, but those have no page.
        item_id:
          message.items && !message.items.deleted_at ? message.items.id : null,
        item_title: message.item_title,
        created_at: message.created_at,
      })),
    hasEarlier: messages.data.length > count,
    isBlocked: block.data !== null,
  };
}

type LoadedMessage = Omit<Message, "item_id"> & {
  items: { id: number; deleted_at: string | null } | null;
};

/**
 * Adds Messages that arrived after the page loaded. The loaded copy of a
 * Message wins, because it knows whether its Item was Deleted since.
 */
export function mergeMessages(loaded: Message[], added: Message[]): Message[] {
  const byId = new Map(added.map((message) => [message.id, message]));
  for (const message of loaded) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export async function setBlocked(
  supabase: Db,
  myId: string,
  userId: unknown,
  blocked: unknown,
): Promise<{ ok: true } | Failure> {
  if (!isUserId(userId) || typeof blocked !== "boolean" || userId === myId) {
    return invalid;
  }

  const { error } = blocked
    ? await supabase.from("blocks").insert({ blocked_id: userId })
    : await supabase
        .from("blocks")
        .delete()
        .eq("blocker_id", myId)
        .eq("blocked_id", userId);
  // Already blocked, for example in another tab.
  if (!error || error.code === "23505") return { ok: true };
  if (error.code === "23503") return notFound;

  console.error("Changing a Block failed", error);
  return failed;
}

export async function reportUser(
  supabase: Rpc,
  {
    userId,
    reason,
    details,
  }: { userId: unknown; reason: unknown; details?: unknown },
): Promise<{ ok: true } | Failure> {
  if (!isUserId(userId)) return notFound;
  const result = await callFunction(
    supabase,
    "report_user",
    {
      p_user_id: userId,
      p_reason: typeof reason === "string" ? reason : null,
      p_details: typeof details === "string" ? details : null,
    },
    {
      ...failures,
      HG400: {
        status: 400,
        error: `Choose a reason, and keep the details under ${MAX_REPORT_DETAILS_LENGTH} characters.`,
      },
      HG404: { status: 404, error: "There are no messages to report" },
      HG429: {
        status: 429,
        error: "You have sent many reports today. Try again tomorrow.",
      },
    },
  );
  return result.ok ? { ok: true } : result;
}
