import MessageButton from "@/components/chats/message-button";
import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { requireUser } from "@/lib/auth/get-user-server";
import { createClient } from "@/lib/supabase/server";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import StatusBadge from "@/components/ui/status-badge";
import {
  Ban,
  CheckCircle2,
  Gift,
  Inbox,
  Undo2,
  MapPin,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import ApproveRejectButton from "@/components/claimrequest/approval-button";
import { getDateFromNow } from "@/lib/date";
import { categoryLabel } from "@/lib/items/item-fields";
import BackButton from "@/components/ui/back-button";
import MarkClaimButton from "@/components/claimrequest/markclaim-button";
import type { ClaimStatus } from "@/components/types/item";

export const metadata: Metadata = { title: "Claims on my items" };

type ClaimTab = {
  status: ClaimStatus;
  label: string;
  empty: { icon: LucideIcon; iconClass: string; title: string; text: string };
};

const TABS: ClaimTab[] = [
  {
    status: "pending",
    label: "Pending",
    empty: {
      icon: Inbox,
      iconClass: "text-muted-foreground",
      title: "Nothing pending",
      text: "When neighbors claim your items, their claims land here.",
    },
  },
  {
    status: "approved",
    label: "Approved",
    empty: {
      icon: CheckCircle2,
      iconClass: "text-primary",
      title: "No approved claims",
      text: "Approved claims show up here until you hand over the item.",
    },
  },
  {
    status: "completed",
    label: "Completed",
    empty: {
      icon: Gift,
      iconClass: "text-primary",
      title: "Nothing handed over yet",
      text: "Items you have passed along will show up here.",
    },
  },
  {
    status: "rejected",
    label: "Rejected",
    empty: {
      icon: XCircle,
      iconClass: "text-muted-foreground",
      title: "No rejected claims",
      text: "Claims you did not choose are kept here for your records.",
    },
  },
  {
    status: "cancelled",
    label: "Cancelled",
    empty: {
      icon: Ban,
      iconClass: "text-muted-foreground",
      title: "No cancelled reservations",
      text: "Reservations you ended without a hand-over are kept here.",
    },
  },
  {
    status: "withdrawn",
    label: "Withdrawn",
    empty: {
      icon: Undo2,
      iconClass: "text-muted-foreground",
      title: "No withdrawn claims",
      text: "Claims that neighbors took back are kept here.",
    },
  },
];

export default async function Request({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const supabase = await createClient();
  const user = await requireUser();
  const params = await searchParams;
  const { status, empty } =
    TABS.find((tab) => tab.status === params.status) ?? TABS[0];
  const EmptyIcon = empty.icon;

  const { data, error } = await supabase
    .from("claims")
    .select("*,items!inner (*),profiles!inner(*)")
    .eq("items.user_id", user.id)
    .eq("status", status)
    .order("created_at", { ascending: false });
  if (error) console.error("Loading the Claims failed", error);

  return (
    <main>
      <Wrapper className="max-w-7xl py-8 md:py-12">
        <BackButton />
        <div className="mt-6 space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-primary" />
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              Your inbox
            </p>
          </div>
          <h1 className="font-serif text-4xl md:text-5xl leading-tight">
            Claims on my items
          </h1>
          <p className="text-muted-foreground">
            Review and respond to neighbors who&apos;d like your items.
          </p>
        </div>

        <Tabs value={status} className="mt-8">
          <TabsList className="w-full justify-start overflow-x-auto">
            {TABS.map((tab) => (
              <TabsTrigger key={tab.status} value={tab.status} asChild>
                <Link href={`/requests?status=${tab.status}`}>{tab.label}</Link>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {error && <LoadError />}

        {data && data.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center mt-10">
            <div className="h-16 w-16 rounded-full bg-secondary/60 flex items-center justify-center mb-5">
              <EmptyIcon className={empty.iconClass} size={28} />
            </div>
            <h3 className="font-serif text-2xl">{empty.title}</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              {empty.text}
            </p>
            {status === "pending" && (
              <Button className="mt-6" asChild>
                <Link href="/upload">Post an item</Link>
              </Button>
            )}
          </div>
        )}

        {data && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mt-10">
            {data.map((claim) => {
              return (
                <div
                  key={claim.id}
                  className="bg-card rounded-lg overflow-hidden shadow-sm flex flex-col"
                >
                  <Link
                    href={`/items/${claim.items.id}`}
                    className="flex flex-col group"
                  >
                    <div className="relative h-60 w-full overflow-hidden bg-secondary/60">
                      {claim.items.deleted_at ? (
                        // A Deleted Item's images are removed from Storage.
                        <div className="h-full flex items-center justify-center bg-secondary/40 text-sm text-muted-foreground">
                          Item deleted
                        </div>
                      ) : (
                        <Image
                          src={claim.items.images[0]}
                          alt={claim.items.title}
                          fill
                          sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        />
                      )}
                      <StatusBadge
                        status={claim.status}
                        className="absolute top-3 left-3"
                      />
                      <span className="absolute top-3 right-3 flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium backdrop-blur-md bg-background/80 text-foreground border border-border/40 capitalize">
                        {categoryLabel(claim.items.category)}
                      </span>
                    </div>
                    <div className="p-5 flex flex-col gap-2">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground capitalize">
                        Claim from {claim.profiles.first_name}{" "}
                        {claim.profiles.last_name}
                      </p>
                      <h3 className="font-serif text-xl leading-tight">
                        {claim.items.title}
                      </h3>
                      <div className="flex items-center justify-between pt-3 mt-2 border-t border-border/60 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} /> {claim.items.barangay},{" "}
                          {claim.items.city}
                        </span>
                        <span>{getDateFromNow(claim.items.created_at)}</span>
                      </div>
                    </div>
                  </Link>
                  <div className="px-5 pb-5 space-y-2">
                    {claim.status === "approved" && (
                      <p className="pb-1 text-sm text-muted-foreground">
                        Message them to agree on when and where to meet. After
                        the hand-over, mark the item as claimed.
                      </p>
                    )}
                    <MessageButton
                      isNextStep={claim.status === "approved"}
                      username={claim.profiles.username}
                      itemId={
                        claim.items.deleted_at ? undefined : claim.items.id
                      }
                      className="w-full"
                    />
                    {claim.status === "pending" && (
                      <ApproveRejectButton data={claim} />
                    )}
                    {claim.status === "approved" && (
                      <MarkClaimButton data={claim} />
                    )}
                    {claim.status === "completed" && (
                      <div className="py-3 px-4 rounded-lg bg-primary/8 border border-primary/20 text-center">
                        <p className="font-serif text-base text-primary">
                          Passed along successfully
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          This item has found a new home.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Wrapper>
    </main>
  );
}
