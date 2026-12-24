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
import type {
  Claim,
  ClaimStatus,
  Item,
  Profile,
} from "@/components/types/item";
import { groupClaims } from "@/lib/claims/group-claims";

export const metadata: Metadata = { title: "Claims on my items" };

type ReceivedClaim = Claim & { profiles: Profile };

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
    .overrideTypes<ReceivedClaim[], { merge: false }>();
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
          <ul className="mt-10 space-y-8">
            {groupClaims(data).map(({ itemId, claims }) => (
              <li
                key={itemId}
                className="bg-card rounded-lg overflow-hidden shadow-sm md:grid md:grid-cols-[16rem_1fr] lg:grid-cols-[20rem_1fr]"
              >
                <ClaimedItem item={claims[0].items} />
                <ul className="divide-y divide-border/60 border-t border-border/60 md:border-t-0 md:border-l">
                  {claims.map((claim) => (
                    <ClaimRow key={claim.id} claim={claim} />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </Wrapper>
    </main>
  );
}

function ClaimedItem({ item }: { item: Item }) {
  return (
    <Link href={`/items/${item.id}`} className="block group">
      <div className="relative h-52 w-full overflow-hidden bg-secondary/60">
        {item.deleted_at ? (
          // A Deleted Item's images are removed from Storage.
          <div className="h-full flex items-center justify-center bg-secondary/40 text-sm text-muted-foreground">
            Item deleted
          </div>
        ) : (
          <Image
            src={item.images[0]}
            alt={item.title}
            fill
            sizes="(min-width: 1024px) 20rem, (min-width: 768px) 16rem, 100vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        )}
        <span className="absolute top-3 right-3 flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium backdrop-blur-md bg-background/80 text-foreground border border-border/40 capitalize">
          {categoryLabel(item.category)}
        </span>
      </div>
      <div className="p-5 space-y-2">
        <h2 className="font-serif text-xl leading-tight break-words">
          {item.title}
        </h2>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin size={12} /> {item.barangay}, {item.city}
        </p>
      </div>
    </Link>
  );
}

function ClaimRow({ claim }: { claim: ReceivedClaim }) {
  const { first_name, last_name, username } = claim.profiles;
  return (
    <li className="p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/u/${username}`}
            className="font-serif text-lg capitalize break-words hover:underline underline-offset-4"
          >
            {first_name} {last_name}
          </Link>
          <p className="text-xs text-muted-foreground">
            Claim sent {getDateFromNow(claim.created_at)}
          </p>
        </div>
        <StatusBadge status={claim.status} className="shrink-0" />
      </div>
      {claim.note && (
        <blockquote className="border-l-2 border-primary/40 pl-4 text-sm">
          <p className="whitespace-pre-line break-words">{claim.note}</p>
          {claim.note_edited_at && (
            <p className="mt-1 text-xs text-muted-foreground">Edited</p>
          )}
        </blockquote>
      )}
      {claim.status === "approved" && (
        <p className="text-sm text-muted-foreground">
          Message them to agree on when and where to meet. After the hand-over,
          mark the item as claimed.
        </p>
      )}
      {claim.status === "completed" && (
        <p className="text-sm text-primary">
          Passed along successfully. This item has found a new home.
        </p>
      )}
      <div className="space-y-2 max-w-md">
        {claim.status === "pending" && <ApproveRejectButton data={claim} />}
        <MessageButton
          isNextStep={claim.status === "approved"}
          username={username}
          itemId={claim.items.deleted_at ? undefined : claim.items.id}
          className="w-full"
        />
        {claim.status === "approved" && <MarkClaimButton data={claim} />}
      </div>
    </li>
  );
}
