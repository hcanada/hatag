import Chat from "@/components/chats/chat";
import ChatMenu from "@/components/chats/chat-menu";
import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import { Button } from "@/components/ui/button";
import { parseId } from "@/lib/api/user-route";
import { requireUser } from "@/lib/auth/get-user-server";
import { loadChat } from "@/lib/chats/chats";
import { loadItem } from "@/lib/items/load-item";
import { createClient } from "@/lib/supabase/server";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Messages" };

const PAGE_SIZE = 50;
const MAX_SHOWN = 1000;

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ item?: string; show?: string }>;
}) {
  const user = await requireUser();
  const username = decodeURIComponent((await params).username);
  const { item: itemParam, show } = await searchParams;
  const count = Math.min(parseId(show ?? "") ?? PAGE_SIZE, MAX_SHOWN);

  const supabase = await createClient();
  const [chat, item] = await Promise.all([
    loadChat(supabase, user.id, username, count),
    itemParam ? loadItem(supabase, itemParam) : null,
  ]);
  if (!chat.ok) {
    if (chat.status === 404) notFound();
    return <LoadError />;
  }

  const { other, messages, hasEarlier, isBlocked } = chat;
  const lastItemId = messages.findLast((m) => m.item_title)?.item_id;
  // Only an Item of one of the two, and not the one they already talk about.
  const about =
    item?.ok &&
    [user.id, other.id].includes(item.item.user_id) &&
    item.item.id !== lastItemId
      ? { id: item.item.id, title: item.item.title }
      : null;

  return (
    <Wrapper className="max-w-3xl flex flex-col h-[calc(100dvh-4.5rem-1px)]">
      <header className="flex items-center gap-2 border-b border-border/60 py-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/messages" aria-label="All messages">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <h1 className="flex-1 min-w-0 truncate font-serif text-xl capitalize">
          {other.deleted_at ? (
            `${other.first_name} ${other.last_name}`
          ) : (
            <Link
              href={`/u/${encodeURIComponent(other.username)}`}
              className="underline-offset-4 hover:underline"
            >
              {other.first_name} {other.last_name}
            </Link>
          )}
        </h1>
        <ChatMenu
          other={other}
          isBlocked={isBlocked}
          canReport={messages.length > 0}
        />
      </header>
      <Chat
        // Start over for another person, or another Item.
        key={`${other.id} ${itemParam}`}
        myId={user.id}
        other={other}
        loadedMessages={messages}
        earlierHref={
          hasEarlier && count < MAX_SHOWN
            ? `?${new URLSearchParams({
                ...(itemParam && { item: itemParam }),
                show: String(count + PAGE_SIZE),
              })}`
            : null
        }
        isBlocked={isBlocked}
        item={about}
      />
    </Wrapper>
  );
}
