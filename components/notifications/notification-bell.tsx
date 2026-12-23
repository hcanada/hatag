"use client";
import type { NotificationList } from "@/components/types/notification";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getDateFromNow } from "@/lib/date";
import { describeNotification } from "@/lib/notifications/notifications";
import { cn } from "@/lib/utils";
import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

async function fetchNotifications(): Promise<NotificationList | null> {
  try {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    // Offline, or the page is closing.
    return null;
  }
}

async function markRead(newestId: number) {
  try {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newest_id: newestId }),
    });
  } catch {
    // They stay unread, and the next load shows that.
  }
}

/** Checks for news on every page change and whenever the tab is shown again. */
export default function NotificationBell() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<NotificationList | null>(null);
  const [failed, setFailed] = useState(false);
  // Only the latest load may change the screen.
  const latestLoad = useRef(0);
  // A load waits for this, or it could bring back a count just cleared.
  const marking = useRef<Promise<void>>(Promise.resolve());

  const load = async () => {
    const thisLoad = ++latestLoad.current;
    await marking.current;
    const loaded = await fetchNotifications();
    if (thisLoad !== latestLoad.current) return null;
    setFailed(!loaded);
    // After a failure, keep showing what was loaded before.
    if (loaded) setList(loaded);
    return loaded;
  };

  useEffect(() => {
    const loadIfVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    loadIfVisible();
    document.addEventListener("visibilitychange", loadIfVisible);
    return () => {
      document.removeEventListener("visibilitychange", loadIfVisible);
    };
  }, [pathname]);

  const handleOpenChange = async (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) return;

    const loaded = await load();
    if (!loaded || loaded.unread === 0) return;
    // The list keeps its unread dots until the next load.
    setList({ ...loaded, unread: 0 });
    marking.current = markRead(loaded.notifications[0].id);
  };

  const unread = list?.unread ?? 0;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative rounded-full"
          aria-label={
            unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
          }
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-destructive text-white text-[11px] font-bold flex items-center justify-center">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={16}
        className="w-88 max-w-(--radix-popover-content-available-width) p-0"
      >
        <h2 className="px-4 py-3 font-serif text-lg border-b border-border/60">
          Notifications
        </h2>
        {list && list.notifications.length > 0 ? (
          <ul className="max-h-96 overflow-y-auto divide-y divide-border/60">
            {list.notifications.map((notification) => {
              const { parts, href } = describeNotification(notification);
              const isUnread = notification.read_at === null;
              return (
                <li key={notification.id}>
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-start gap-3 px-4 py-3 text-sm hover:bg-secondary/60 transition-colors",
                      isUnread && "bg-primary/5",
                    )}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="break-words">
                        {parts.map(({ text, strong }, index) =>
                          strong ? (
                            <strong key={index} className="font-semibold">
                              {text}
                            </strong>
                          ) : (
                            text
                          ),
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {getDateFromNow(notification.created_at)}
                      </p>
                    </div>
                    {isUnread && (
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
                        <span className="sr-only">Unread</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            {list
              ? "Nothing yet. News about your claims and items will show up here."
              : failed
                ? "We could not load your notifications. Please try again in a moment."
                : "Loading..."}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
