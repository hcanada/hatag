import MessageButton from "@/components/chats/message-button";
import { OwnNote } from "@/components/claimrequest/claim-note";
import SalamatButton from "@/components/claimrequest/salamat-button";
import WithdrawButton from "@/components/claimrequest/withdraw-button";
import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import type { MyClaim } from "@/components/types/item";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/ui/status-badge";
import { requireUser } from "@/lib/auth/get-user-server";
import { getDateFromNow } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { HandHeart, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = { title: "My claims" };

export default async function MyClaims() {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("my_claims")
    .order("created_at", { ascending: false });
  if (error) console.error("Loading the user's own Claims failed", error);
  const claims: MyClaim[] | null = data;

  return (
    <main>
      <Wrapper className="max-w-7xl py-8 md:py-12">
        <BackButton />
        <div className="mt-6 space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-primary" />
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              Items you asked for
            </p>
          </div>
          <h1 className="font-serif text-4xl md:text-5xl leading-tight">
            My claims
          </h1>
          <p className="text-muted-foreground">
            Every claim you have sent, and where it stands now.
          </p>
        </div>

        {error && <LoadError />}

        {claims && claims.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center mt-10">
            <div className="h-16 w-16 rounded-full bg-secondary/60 flex items-center justify-center mb-5">
              <HandHeart className="text-muted-foreground" size={28} />
            </div>
            <h2 className="font-serif text-2xl">No claims yet</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-6 max-w-sm">
              When you claim an item, you can follow it here.
            </p>
            <Button asChild>
              <Link href="/items">Browse items</Link>
            </Button>
          </div>
        )}

        {claims && claims.length > 0 && (
          <ul className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mt-10">
            {claims.map((claim) => (
              <li
                key={claim.id}
                className="bg-card rounded-lg overflow-hidden shadow-sm flex flex-col"
              >
                {claim.item_deleted ? (
                  <ClaimCard claim={claim} />
                ) : (
                  <Link
                    href={`/items/${claim.item_id}`}
                    className="block group"
                  >
                    <ClaimCard claim={claim} />
                  </Link>
                )}
                {(!claim.item_deleted || claim.note) && (
                  <div className="px-5 pb-5 mt-auto space-y-2">
                    <OwnNote
                      claimId={claim.id}
                      note={claim.note}
                      canEdit={claim.status === "pending"}
                    />
                    {!claim.item_deleted && (
                      <>
                        {claim.status === "approved" && (
                          <p className="pb-1 text-sm text-muted-foreground">
                            It is reserved for you. Message the owner to agree
                            on when and where to meet.
                          </p>
                        )}
                        <MessageButton
                          isNextStep={claim.status === "approved"}
                          username={claim.owner_username}
                          itemId={claim.item_id}
                          className="w-full"
                        />
                        {(claim.status === "pending" ||
                          claim.status === "approved") && (
                          <WithdrawButton
                            claimId={claim.id}
                            isReserved={claim.status === "approved"}
                          />
                        )}
                        {claim.status === "completed" && (
                          <SalamatButton
                            claimId={claim.id}
                            ownerName={claim.owner_first_name ?? "the owner"}
                            saidSalamat={claim.said_salamat}
                          />
                        )}
                      </>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Wrapper>
    </main>
  );
}

function ClaimCard({ claim }: { claim: MyClaim }) {
  return (
    <>
      <div className="relative h-60 w-full overflow-hidden bg-secondary/60">
        {claim.item_image ? (
          <Image
            src={claim.item_image}
            alt={claim.item_title}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="h-full flex items-center justify-center bg-secondary/40 text-sm text-muted-foreground">
            {claim.item_deleted ? "Item deleted" : "No photo"}
          </div>
        )}
        <StatusBadge status={claim.status} className="absolute top-3 left-3" />
      </div>
      <div className="p-5 flex flex-col gap-2">
        <h2 className="font-serif text-xl leading-tight break-words">
          {claim.item_title}
        </h2>
        <div className="flex items-center justify-between gap-3 pt-3 mt-2 border-t border-border/60 text-xs text-muted-foreground">
          {claim.item_city && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={12} /> {claim.item_barangay}, {claim.item_city}
            </span>
          )}
          <span>Claim sent {getDateFromNow(claim.created_at)}</span>
        </div>
      </div>
    </>
  );
}
