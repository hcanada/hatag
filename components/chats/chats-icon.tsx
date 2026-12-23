"use client";
import CountBadge from "@/components/layout/count-badge";
import {
  announceCountChanged,
  useNavCount,
} from "@/components/layout/use-nav-count";
import { Button } from "@/components/ui/button";
import { MessageCircle } from "lucide-react";
import Link from "next/link";

const COUNT_URL = "/api/messages";

/** Tells the icon that a Message arrived or was read, so it counts again. */
export const announceChatsChanged = () => announceCountChanged(COUNT_URL);

/** Links to the Chats, with the number of Chats that have unread Messages. */
export default function ChatsIcon() {
  const unread = useNavCount(COUNT_URL);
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
