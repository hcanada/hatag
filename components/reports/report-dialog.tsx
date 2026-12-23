"use client";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { readError } from "@/lib/read-error";
import {
  MAX_REPORT_DETAILS_LENGTH,
  type ReportReason,
  type ReportSubject,
} from "@/lib/reports/reports";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

type ReportDialogProps = {
  open: boolean;
  onClose: () => void;
  subject: ReportSubject;
  title: ReactNode;
  /** What the Report sends, and what happens next. */
  description: string;
  reasons: ReportReason[];
  /** Shown once the Report was sent. */
  thanks: string;
};

export default function ReportDialog({
  open,
  onClose,
  ...form
}: ReportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <ReportForm {...form} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function ReportForm({
  subject,
  title,
  description,
  reasons,
  thanks,
  onDone,
}: Omit<ReportDialogProps, "open" | "onClose"> & { onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...subject, reason, details }),
      });
      if (!res.ok) {
        toast.error(await readError(res), { duration: 5000 });
        return;
      }
      toast.success("Report sent", { description: thanks, duration: 5000 });
      onDone();
    } catch {
      toast.error("Your report was not sent. Check your connection.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="font-serif text-2xl">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="report-reason">Reason</Label>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger id="report-reason" className="w-full">
            <SelectValue placeholder="Choose a reason" />
          </SelectTrigger>
          <SelectContent>
            {reasons.map(({ code, label }) => (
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
