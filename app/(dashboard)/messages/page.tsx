import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/get-user-server";
import { chatPath, loadChats } from "@/lib/chats/chats";
import { getDateFromNow } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Messages" };

export default async function Messages() {
  await requireUser();
  const chats = await loadChats(await createClient());

  return (
    <main>
      <Wrapper className="max-w-3xl py-8 md:py-12">
        <h1 className="font-serif text-4xl md:text-5xl leading-tight">
          Messages
        </h1>

        {!chats && <LoadError />}

        {chats && chats.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-16 w-16 rounded-full bg-secondary/60 flex items-center justify-center mb-5">
              <MessageCircle className="text-muted-foreground" size={28} />
            </div>
            <h2 className="font-serif text-2xl">No messages yet</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              To start a chat, open an item or a neighbor&apos;s profile and
              choose Message.
            </p>
            <Button className="mt-6" asChild>
              <Link href="/items">Browse items</Link>
            </Button>
          </div>
        )}

        {chats && chats.length > 0 && (
          <ul className="mt-8 divide-y divide-border/60">
            {chats.map((chat) => (
              <li key={chat.user_id}>
                <Link
                  href={chatPath(chat.username)}
                  className="flex items-center gap-4 px-2 py-4 rounded-lg hover:bg-secondary/40 transition-colors"
                >
                  <div className="size-12 shrink-0 rounded-full bg-primary/15 ring-1 ring-primary/20 flex items-center justify-center font-serif text-primary text-lg capitalize">
                    {chat.first_name?.[0]}
                    {chat.last_name?.[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <h2
                        className={cn(
                          "truncate capitalize",
                          chat.unread && "font-semibold",
                        )}
                      >
                        {chat.first_name} {chat.last_name}
                      </h2>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {getDateFromNow(chat.last_message_at)}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "truncate text-sm",
                        chat.unread
                          ? "font-medium text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {chat.last_message_is_mine && "You: "}
                      {chat.last_message}
                    </p>
                  </div>
                  {chat.unread && (
                    <span className="size-2.5 shrink-0 rounded-full bg-primary">
                      <span className="sr-only">Unread</span>
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Wrapper>
    </main>
  );
}
