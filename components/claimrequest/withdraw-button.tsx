"use client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { send } from "@/lib/api/send";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type WithdrawButtonProps = {
  claimId: number;
  /** The Claim is Approved, so withdrawing it ends the Reservation. */
  isReserved: boolean;
};

/** Lets a Claimant take back a Pending or an Approved Claim. */
export default function WithdrawButton({
  claimId,
  isReserved,
}: WithdrawButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Until the page shows the result.
  const [isPending, startTransition] = useTransition();

  const handleWithdraw = () => {
    setOpen(false);
    startTransition(async () => {
      const result = await send("POST", "/api/requestclaim", {
        id: claimId,
        action: "withdraw",
      });
      if (result.ok) toast.success("Claim withdrawn", { duration: 5000 });
      else toast.error(result.error, { duration: 5000 });
      // Shows the new state, also when the owner was faster.
      startTransition(() => router.refresh());
    });
  };

  return (
    <>
      <Button
        variant="outline"
        className="w-full"
        onClick={() => setOpen(true)}
        disabled={isPending}
      >
        {isPending ? "Withdrawing..." : "Withdraw claim"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              Withdraw your claim?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <p>
              {isReserved
                ? "This item is reserved for you."
                : "The owner has not decided on your claim yet."}
            </p>
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
              <p className="font-medium text-foreground mb-2">This will:</p>
              <ul className="list-disc pl-5 space-y-1">
                {isReserved ? (
                  <>
                    <li>End your reservation and tell the owner</li>
                    <li>Make the item available to other neighbors</li>
                  </>
                ) : (
                  <li>Take your claim off the owner&apos;s pending list</li>
                )}
              </ul>
            </div>
            <p>You can claim it again while it is available.</p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep claim</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleWithdraw}>
              Withdraw claim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
