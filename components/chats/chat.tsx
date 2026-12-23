"use client";
import { announceChatsChanged } from "@/components/chats/chats-icon";
import type { ChatPerson, Message } from "@/components/types/chat";
import { Button } from "@/components/ui/button";
import SafetyReminder from "@/components/ui/safety-reminder";
import { Textarea } from "@/components/ui/textarea";
import { MAX_MESSAGE_LENGTH, mergeMessages } from "@/lib/chats/chats";
import { getDateFromNow } from "@/lib/date";
import { readError } from "@/lib/read-error";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Package, SendHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type ChatProps = {
  myId: string;
  other: ChatPerson;
  loadedMessages: Message[];
  /** Shows more of the Chat. Null when all of it is shown. */
  earlierHref: string | null;
  isBlocked: boolean;
  /** The Item the user came from. It goes along with their next Message. */
  item: { id: number; title: string } | null;
};

/** The Messages with one person, live, and the box to write to them. */
export default function Chat({
  myId,
  other,
  loadedMessages,
  earlierHref,
  isBlocked,
  item,
}: ChatProps) {
  const router = useRouter();
  const [received, setReceived] = useState<Message[]>([]);
  const chatId = loadedMessages[0]?.chat_id;
  const messages = mergeMessages(
    loadedMessages,
    // The live feed brings the Messages of all the user's Chats.
    received.filter(
      (message) =>
        message.sender_id === other.id || message.chat_id === chatId,
    ),
  );
  const newest = messages.at(-1);
  const newestId = newest?.id ?? 0;
  const newestTheirId = newest?.sender_id === other.id ? newest.id : 0;

  useEffect(() => {
    const supabase = createClient();
    // A fresh name each time: a channel cannot be joined again after leaving.
    const channel = supabase
      .channel(`chat-${crypto.randomUUID()}`)
      .on<Message>(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        ({ new: message }) => {
          setReceived((all) => [...all, message]);
          if (message.sender_id !== other.id) announceChatsChanged();
        },
      );

    let left = false;
    // Without the user's token, the database would send nothing.
    supabase.realtime.setAuth().then(() => {
      if (left) return;
      channel.subscribe((status) => {
        // Also after a lost connection: load what was missed meanwhile.
        if (status === "SUBSCRIBED") router.refresh();
      });
    });

    // Phones cut the connection of a hidden tab.
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      left = true;
      document.removeEventListener("visibilitychange", refreshIfVisible);
      supabase.removeChannel(channel);
    };
  }, [other.id, router]);

  useEffect(() => {
    if (newestTheirId === 0) return;
    const markRead = async () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", markRead);
      try {
        await fetch("/api/messages", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ with: other.id, newest_id: newestTheirId }),
        });
        announceChatsChanged();
      } catch {
        // It stays unread, and the next visit marks it.
      }
    };
    document.addEventListener("visibilitychange", markRead);
    markRead();
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [newestTheirId, other.id]);

  // Follow new Messages, unless the user scrolled up to read older ones.
  const list = useRef<HTMLDivElement>(null);
  const isAtBottom = useRef(true);
  useEffect(() => {
    if (list.current && isAtBottom.current) {
      list.current.scrollTop = list.current.scrollHeight;
    }
  }, [newestId]);

  return (
    <>
      <div
        ref={list}
        onScroll={({ currentTarget: el }) => {
          isAtBottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        // Relative, or the hidden labels below would make the page scroll too.
        className="relative flex-1 min-h-0 overflow-y-auto py-4 flex flex-col"
      >
        {earlierHref ? (
          <Button variant="ghost" size="sm" className="self-center" asChild>
            <Link href={earlierHref} replace scroll={false}>
              Show earlier messages
            </Link>
          </Button>
        ) : (
          <div className="mb-6 -mt-2">
            <SafetyReminder />
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Never send money for a free item. If you report this chat, its
              latest messages are reviewed. Messages are deleted after 6 months.
            </p>
          </div>
        )}
        <div role="log" className="mt-auto space-y-2">
          {messages.map((message, index) => (
            <MessageBubble
              key={message.id}
              message={message}
              isMine={message.sender_id === myId}
              showTime={!isFollowedUp(message, messages[index + 1])}
            />
          ))}
        </div>
      </div>

      {other.deleted_at ? (
        <p className="border-t border-border/60 py-5 text-center text-sm text-muted-foreground">
          This person deleted their account.
        </p>
      ) : isBlocked ? (
        <p className="border-t border-border/60 py-5 text-center text-sm text-muted-foreground">
          You blocked this person. Unblock them from the menu to send messages.
        </p>
      ) : (
        <Composer
          otherId={other.id}
          item={item}
          onSent={(message) => {
            isAtBottom.current = true;
            setReceived((all) => [...all, message]);
            // The first Message creates the Chat, and the page needs its ID.
            if (chatId === undefined) router.refresh();
          }}
        />
      )}
    </>
  );
}

/** The same person wrote again within 5 minutes, so one time is enough. */
function isFollowedUp(message: Message, next: Message | undefined) {
  return (
    next?.sender_id === message.sender_id &&
    Date.parse(next.created_at) - Date.parse(message.created_at) < 5 * 60_000
  );
}

function MessageBubble({
  message,
  isMine,
  showTime,
}: {
  message: Message;
  isMine: boolean;
  showTime: boolean;
}) {
  return (
    <div className={cn("flex flex-col", isMine ? "items-end" : "items-start")}>
      {message.item_title && (
        <div className="mt-3 mb-1 inline-flex max-w-[80%] items-center gap-2 rounded-lg border border-border/60 px-3 py-1.5 text-xs text-muted-foreground">
          <Package className="size-3.5 shrink-0" />
          {message.item_id ? (
            <Link
              href={`/items/${message.item_id}`}
              className="truncate underline-offset-2 hover:underline"
            >
              {message.item_title}
            </Link>
          ) : (
            <span className="truncate">{message.item_title} (deleted)</span>
          )}
        </div>
      )}
      {/* Plain text on purpose: a link in a Message must not be clickable. */}
      <p
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap break-words",
          isMine
            ? "bg-primary text-primary-foreground rounded-br-md"
            : "bg-secondary text-secondary-foreground rounded-bl-md",
        )}
      >
        <span className="sr-only">{isMine ? "You: " : "Them: "}</span>
        {message.body}
      </p>
      {showTime && (
        <time
          dateTime={message.created_at}
          // The browser may render a moment later than the server did.
          suppressHydrationWarning
          className="mt-0.5 px-1 text-[11px] text-muted-foreground"
        >
          {getDateFromNow(message.created_at)}
        </time>
      )}
    </div>
  );
}

function Composer({
  otherId,
  item,
  onSent,
}: {
  otherId: string;
  item: ChatProps["item"];
  onSent: (message: Message) => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  // Goes along with one Message only.
  const [attached, setAttached] = useState(item);
  const input = useRef<HTMLTextAreaElement>(null);

  const send = async () => {
    if (sending || !text.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: otherId,
          body: text,
          item_id: attached?.id,
        }),
      });
      if (!res.ok) {
        toast.error(await readError(res), { duration: 5000 });
        return;
      }
      onSent(await res.json());
      setText("");
      setAttached(null);
    } catch {
      toast.error("Your message was not sent. Check your connection.");
    } finally {
      setSending(false);
      input.current?.focus();
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      className="border-t border-border/60 py-3"
    >
      {attached && (
        <div className="mb-2 flex items-center gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
          <Package className="size-3.5 shrink-0" />
          <span className="flex-1 truncate">About: {attached.title}</span>
          <button
            type="button"
            onClick={() => setAttached(null)}
            aria-label="Do not mention this item"
            className="hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          ref={input}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // On a touch keyboard, Enter starts a new line.
            const sends =
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing &&
              !window.matchMedia("(pointer: coarse)").matches;
            if (!sends) return;
            event.preventDefault();
            send();
          }}
          placeholder="Write a message"
          aria-label="Message"
          maxLength={MAX_MESSAGE_LENGTH}
          rows={1}
          className="max-h-40 min-h-10 resize-none"
        />
        <Button
          type="submit"
          size="icon"
          className="size-10 shrink-0"
          disabled={sending || !text.trim()}
          aria-label="Send"
        >
          <SendHorizontal className="size-4" />
        </Button>
      </div>
    </form>
  );
}
