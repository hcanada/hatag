"use client";
import ReportDialog from "@/components/reports/report-dialog";
import type { ChatPerson } from "@/components/types/chat";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { send } from "@/lib/api/send";
import { PERSON_REASONS } from "@/lib/reports/reports";
import { Ban, EllipsisVertical, Flag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type ChatMenuProps = {
  other: ChatPerson;
  isBlocked: boolean;
  /** There is nothing to report before the first Message. */
  canReport: boolean;
};

/** Block, unblock and report the other person in a Chat. */
export default function ChatMenu({
  other,
  isBlocked,
  canReport,
}: ChatMenuProps) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"block" | "report" | null>(null);
  const close = (open: boolean) => {
    if (!open) setDialog(null);
  };

  const setBlocked = async (blocked: boolean) => {
    setDialog(null);
    // The menu is closed by now, so the progress shows in the toast.
    const id = toast.loading(blocked ? "Blocking..." : "Unblocking...");
    const result = await send("POST", "/api/blocks", {
      user_id: other.id,
      blocked,
    });
    if (result.ok) {
      const done = blocked ? "You blocked" : "You unblocked";
      toast.success(`${done} ${other.first_name}`, { id });
    } else {
      toast.error(result.error, { id, duration: 5000 });
    }
    router.refresh();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Chat options">
            <EllipsisVertical className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canReport && (
            <DropdownMenuItem onSelect={() => setDialog("report")}>
              <Flag /> Report
            </DropdownMenuItem>
          )}
          {!other.deleted_at && (
            <DropdownMenuItem
              onSelect={() =>
                isBlocked ? setBlocked(false) : setDialog("block")
              }
            >
              <Ban /> {isBlocked ? "Unblock" : "Block"}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dialog === "block"} onOpenChange={close}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">
              Block <span className="capitalize">{other.first_name}</span>?
            </DialogTitle>
            <DialogDescription>
              They will not be told that you blocked them.
            </DialogDescription>
          </DialogHeader>
          <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
            <li>Neither of you can send messages in this chat</li>
            <li>They cannot claim your items</li>
            <li>Claims they already sent stay, and you can reject them</li>
          </ul>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => setBlocked(true)}>
              Block
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReportDialog
        open={dialog === "report"}
        onClose={() => setDialog(null)}
        subject={{ user_id: other.id }}
        title={
          <>
            Report <span className="capitalize">{other.first_name}</span>
          </>
        }
        description="This sends a copy of the last 20 messages in this chat to the people who run Hatag, so they can review them."
        reasons={PERSON_REASONS}
        thanks={
          other.deleted_at
            ? "Thank you for telling us."
            : "You can also block this person from the same menu."
        }
      />
    </>
  );
}
