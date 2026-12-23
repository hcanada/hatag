"use client";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MAX_REPORT_DETAILS_LENGTH, REPORT_REASONS } from "@/lib/chats/chats";
import { readError } from "@/lib/read-error";
import { Ban, EllipsisVertical, Flag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

const post = (url: string, body: object) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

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
    const res = await post("/api/blocks", { user_id: other.id, blocked });
    if (res.ok) {
      toast.success(
        blocked
          ? `You blocked ${other.first_name}`
          : `You unblocked ${other.first_name}`,
      );
    } else {
      toast.error(await readError(res), { duration: 5000 });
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
          <DropdownMenuItem
            onSelect={() => (isBlocked ? setBlocked(false) : setDialog("block"))}
          >
            <Ban /> {isBlocked ? "Unblock" : "Block"}
          </DropdownMenuItem>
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

      <Dialog open={dialog === "report"} onOpenChange={close}>
        <DialogContent className="sm:max-w-md">
          <ReportForm other={other} onDone={() => setDialog(null)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function ReportForm({
  other,
  onDone,
}: {
  other: ChatPerson;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    const res = await post("/api/reports", {
      user_id: other.id,
      reason,
      details,
    });
    setSending(false);
    if (!res.ok) {
      toast.error(await readError(res), { duration: 5000 });
      return;
    }
    toast.success("Report sent", {
      description: "You can also block this person from the same menu.",
      duration: 5000,
    });
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="font-serif text-2xl">
          Report <span className="capitalize">{other.first_name}</span>
        </DialogTitle>
        <DialogDescription>
          This sends a copy of the last 20 messages in this chat to the people
          who run Hatag, so they can review them.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="report-reason">Reason</Label>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger id="report-reason" className="w-full">
            <SelectValue placeholder="Choose a reason" />
          </SelectTrigger>
          <SelectContent>
            {REPORT_REASONS.map(({ code, label }) => (
              <SelectItem key={code} value={code}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="report-details">Details (optional)</Label>
        <Textarea
          id="report-details"
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          maxLength={MAX_REPORT_DETAILS_LENGTH}
          className="min-h-20 max-h-40"
        />
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={!reason || sending}>
          {sending ? "Sending..." : "Send report"}
        </Button>
      </DialogFooter>
    </form>
  );
}
