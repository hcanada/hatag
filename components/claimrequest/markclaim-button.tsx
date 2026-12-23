"use client";

import { toast } from "sonner";
import { Button } from "../ui/button";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Claim } from "../types/item";
import { send } from "@/lib/api/send";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
const ACTIONS = {
  claimed: {
    busy: "Saving...",
    done: "Item marked as claimed",
    description: undefined,
  },
  cancel: {
    busy: "Cancelling...",
    done: "Reservation cancelled",
    description: "The item is available again.",
  },
};

interface ApproveRejectButtonProps {
  data: Claim;
}
export default function MarkClaimButton({ data }: ApproveRejectButtonProps) {
  const router = useRouter();
  const [action, setAction] = useState<keyof typeof ACTIONS>("claimed");
  // Until the page shows the result.
  const [isPending, startTransition] = useTransition();
  const [openClaimed, setOpenClaimed] = useState(false);
  const [openCancel, setOpenCancel] = useState(false);

  const handleClick = (action: keyof typeof ACTIONS) => {
    setAction(action);
    startTransition(async () => {
      const result = await send("POST", "/api/requestclaim", {
        id: data.id,
        action,
      });
      if (result.ok) {
        toast.success(ACTIONS[action].done, {
          description: ACTIONS[action].description,
          duration: 5000,
        });
      } else {
        toast.error(result.error, { duration: 5000 });
      }
      startTransition(() => router.refresh());
    });
  };

  const label = (name: keyof typeof ACTIONS, text: string) =>
    isPending && action === name ? ACTIONS[name].busy : text;

  return (
    <>
      <div className="w-full flex gap-3">
        <Button
          className="flex-1"
          onClick={() => setOpenClaimed(true)}
          disabled={isPending}
        >
          {label("claimed", "Mark as claimed")}
        </Button>
        <Button
          className="flex-1"
          onClick={() => setOpenCancel(true)}
          variant="outline"
          disabled={isPending}
        >
          {label("cancel", "Cancel reservation")}
        </Button>
      </div>

      {/* Mark as Claimed Dialog */}
      <Dialog open={openClaimed} onOpenChange={setOpenClaimed}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              Pass it on?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <p>Confirm that the item has been handed over to the neighbor.</p>
            <div className="rounded-lg border border-accent/40 bg-accent/20 p-4">
              <p className="font-medium text-foreground mb-2">This will:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Mark the item as successfully shared</li>
                <li>Complete the exchange</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              disabled={isPending}
              onClick={() => {
                setOpenClaimed(false);
                handleClick("claimed");
              }}
            >
              {label("claimed", "Confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Reservation Dialog */}
      <Dialog open={openCancel} onOpenChange={setOpenCancel}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              Cancel this reservation?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <p>The person it was reserved for will lose their reservation.</p>
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
              <p className="font-medium text-foreground mb-2">This will:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Make the item available again</li>
                <li>End the current reservation</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep reservation</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() => {
                setOpenCancel(false);
                handleClick("cancel");
              }}
            >
              {label("cancel", "Cancel reservation")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
