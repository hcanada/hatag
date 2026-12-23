"use client";
import { useRouter } from "next/navigation";
import { announceClaimDecided } from "../layout/NavBarMenu";
import { Button } from "../ui/button";
import { toast } from "sonner";
import { useState, useTransition } from "react";
import { chatPath } from "@/lib/chats/chats";
import Link from "next/link";
import type { Claim, Profile } from "../types/item";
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
  approved: {
    busy: "Approving...",
    done: "Claim approved!",
    description:
      "The item is reserved. Message them to agree on when and where to meet.",
  },
  rejected: {
    busy: "Rejecting...",
    done: "Claim rejected",
    description: undefined,
  },
};

interface ApproveRejectButtonProps {
  data: Claim & { profiles: Pick<Profile, "username"> };
}
export default function ApproveRejectButton({
  data,
}: ApproveRejectButtonProps) {
  const router = useRouter();
  const [action, setAction] = useState<keyof typeof ACTIONS>("approved");
  // Until the page shows the result.
  const [isPending, startTransition] = useTransition();
  const [openApprove, setOpenApprove] = useState(false);
  const [openReject, setOpenReject] = useState(false);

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
          duration: action === "approved" ? 10_000 : 5000,
          // The Claim moves to another tab, and its Message button with it.
          action: action === "approved" && (
            <Button size="sm" className="ml-auto" asChild>
              <Link href={chatPath(data.profiles.username, data.item_id)}>
                Message
              </Link>
            </Button>
          ),
        });
      } else {
        toast.error(result.error, { duration: 5000 });
      }
      announceClaimDecided();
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
          onClick={() => setOpenApprove(true)}
          disabled={isPending}
        >
          {label("approved", "Approve")}
        </Button>
        <Button
          className="flex-1"
          onClick={() => setOpenReject(true)}
          variant="outline"
          disabled={isPending}
        >
          {label("rejected", "Reject")}
        </Button>
      </div>

      {/* Approve Dialog */}
      <Dialog open={openApprove} onOpenChange={setOpenApprove}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              Approve this claim?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <p>You&apos;re about to approve this claim.</p>
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
              <p className="font-medium text-foreground mb-2">This will:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Reserve the item for this neighbor</li>
                <li>Reject all other pending claims</li>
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
                setOpenApprove(false);
                handleClick("approved");
              }}
            >
              {label("approved", "Approve")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={openReject} onOpenChange={setOpenReject}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              Reject this claim?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <p>
              The item stays available, and this neighbor can send a new claim.
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() => {
                setOpenReject(false);
                handleClick("rejected");
              }}
            >
              {label("rejected", "Reject")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
