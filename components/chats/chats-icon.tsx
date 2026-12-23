"use client";
import CountBadge from "@/components/layout/count-badge";
import { usePageShown } from "@/components/layout/use-page-shown";
import { Button } from "@/components/ui/button";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const CHANGED = "hatag:chats-changed";

/** Tells the icon that a Message arrived or was read, so it counts again. */
export function announceChatsChanged() {
  window.dispatchEvent(new Event(CHANGED));
}

/** Links to the Chats, with the number of Chats that have unread Messages. */
export default function ChatsIcon() {
  const [unread, setUnread] = useState(0);
  // Only the latest load may change the screen.
  const latestLoad = useRef(0);

  const load = useCallback(async () => {
    const thisLoad = ++latestLoad.current;
    try {
      const res = await fetch("/api/messages", { cache: "no-store" });
      if (!res.ok) return;
      const body: { unread: number } = await res.json();
      if (thisLoad === latestLoad.current) setUnread(body.unread);
    } catch {
      // Offline, or the page is closing. Keep the last count.
    }
  }, []);

  usePageShown(load);
  useEffect(() => {
    window.addEventListener(CHANGED, load);
    return () => window.removeEventListener(CHANGED, load);
  }, [load]);

  return (
    <Button
      variant="ghost"
      size="icon"
      className="relative rounded-full"
      asChild
    >
      <Link
        href="/messages"
        aria-label={unread > 0 ? `Messages, ${unread} unread` : "Messages"}
      >
        <MessageCircle className="size-5" />
        <CountBadge count={unread} />
      </Link>
    </Button>
  );
}
