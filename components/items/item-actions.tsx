"use client";
import DialogAuth from "@/components/auth/dialog-auth-form";
import WithdrawButton from "@/components/claimrequest/withdraw-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ItemView } from "@/lib/items/item-view";
import { send } from "@/lib/api/send";
import { cn } from "@/lib/utils";
import { Edit, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type ItemActionsProps = { itemId: number; view: ItemView };

/** What the viewer can do with an Item, or why they cannot do anything. */
export default function ItemActions({ itemId, view }: ItemActionsProps) {
  switch (view.state) {
    case "owner-available":
      return (
        <>
          <Button className="w-full relative" size="lg" asChild>
            <Link href="/requests">
              <Users className="h-5 w-5" />
              View claims
              {view.pendingClaims > 0 && (
                <span className="absolute -top-2 -right-2 w-6 h-6 bg-destructive text-destructive-foreground text-xs font-bold rounded-full flex items-center justify-center">
                  {view.pendingClaims}
                </span>
              )}
            </Link>
          </Button>
          <div className="flex gap-2 mt-3">
            <Button variant="outline" className="flex-1" asChild>
              <Link href={`/items/${itemId}/edit`}>
                <Edit className="h-4 w-4" />
                Edit
              </Link>
            </Button>
            <DeleteButton itemId={itemId} isReserved={false} />
          </div>
        </>
      );
    case "owner-reserved":
      return (
        <>
          <Notice tone="reserved" title="This item is reserved">
            Waiting for the neighbor to pick up.
          </Notice>
          <div className="flex flex-col gap-2 mt-3">
            <Button size="lg" asChild>
              <Link href="/requests?status=approved">
                <Users className="h-5 w-5" />
                View claims
              </Link>
            </Button>
            <DeleteButton itemId={itemId} isReserved />
          </div>
        </>
      );
    case "owner-claimed":
      return (
        <Notice tone="good" title="Passed along successfully">
          This item has found a new home.
        </Notice>
      );
    case "anonymous":
      return <LogInToClaim />;
    case "can-claim":
      return <SendClaim itemId={itemId} />;
    case "claim-pending":
      return (
        <div className="space-y-3">
          <Notice tone="good" title="Claim sent">
            The owner will review your claim.
          </Notice>
          <WithdrawButton claimId={view.claimId} isReserved={false} />
        </div>
      );
    case "reserved-for-you":
      return (
        <div className="space-y-3">
          <Notice tone="good" title="Reserved for you">
            Message the owner to agree on when and where to meet.
          </Notice>
          <WithdrawButton claimId={view.claimId} isReserved />
        </div>
      );
    case "reserved-for-other":
      return (
        <Notice tone="reserved" title="Already reserved">
          This item is reserved for another neighbor.
        </Notice>
      );
    case "received":
      return (
        <Notice tone="good" title="You received this item">
          Enjoy your new find.
        </Notice>
      );
    case "claimed-by-other":
      return <Notice tone="quiet" title="This item has found its home" />;
  }
}

const TONES = {
  good: ["bg-primary/8 border border-primary/20", "text-primary"],
  reserved: [
    "bg-amber-500/10 border border-amber-500/30",
    "text-amber-700 dark:text-amber-400",
  ],
  quiet: ["bg-secondary/50", "text-muted-foreground"],
};

function Notice({
  tone,
  title,
  children,
}: {
  tone: keyof typeof TONES;
  title: string;
  children?: string;
}) {
  const [box, heading] = TONES[tone];
  return (
    <div className={cn("p-5 rounded-lg text-center", box)}>
      <p className={cn("font-serif text-lg", heading)}>{title}</p>
      {children && (
        <p className="text-sm text-muted-foreground mt-1">{children}</p>
      )}
    </div>
  );
}

function LogInToClaim() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} size="lg" className="w-full">
        Claim this item
      </Button>
      <DialogAuth open={open} setOpen={setOpen} reason="claim" />
    </>
  );
}

function SendClaim({ itemId }: { itemId: number }) {
  const router = useRouter();
  // Until the page shows the result.
  const [isPending, startTransition] = useTransition();

  const handleClaim = () =>
    startTransition(async () => {
      const result = await send("POST", "/api/claims", { item_id: itemId });
      if (!result.ok) toast.error(result.error, { duration: 5000 });
      // Shows the new state, also when someone else was faster.
      startTransition(() => router.refresh());
    });

  return (
    <Button
      onClick={handleClaim}
      disabled={isPending}
      size="lg"
      className="w-full"
    >
      {isPending ? "Sending..." : "Claim this item"}
    </Button>
  );
}

function DeleteButton({
  itemId,
  isReserved,
}: {
  itemId: number;
  isReserved: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Until the next page shows.
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    setOpen(false);
    startTransition(async () => {
      const result = await send("POST", `/api/delete-item/${itemId}`);
      if (!result.ok) {
        toast.error(result.error, { duration: 5000 });
        startTransition(() => router.refresh());
        return;
      }
      toast.success(
        isReserved
          ? "Item deleted. The reservation was cancelled."
          : "Item deleted. Any pending claims were rejected.",
      );
      // The Item's own page is a 404 from now on.
      startTransition(() => router.replace("/profile"));
    });
  };

  return (
    <>
      <Button
        variant="outline"
        className="flex-1 text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
        onClick={() => setOpen(true)}
        disabled={isPending}
      >
        <Trash2 className="h-4 w-4" />
        {isPending ? "Deleting..." : "Delete"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              {isReserved ? "Delete reserved item?" : "Delete this item?"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <p>
              {isReserved
                ? "This item is currently marked as reserved."
                : "This item may have pending claims."}
            </p>
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4">
              <p className="font-medium text-foreground mb-2">
                Deleting it will:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  {isReserved
                    ? "Cancel the reservation"
                    : "Reject all pending claims"}
                </li>
                <li>Remove the item from public view</li>
              </ul>
            </div>
            <p className="font-medium text-destructive">
              This action cannot be undone.
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete}>
              Confirm delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
