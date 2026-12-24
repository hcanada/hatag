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
import { Textarea } from "@/components/ui/textarea";
import { send } from "@/lib/api/send";
import { MAX_NOTE } from "@/lib/claims/claims";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";

type NoteDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  initialNote?: string;
  submit: string;
  busy: string;
  /** Sends the Note. `method` and `body` are for /api/claims. */
  method: "POST" | "PATCH";
  body: { item_id: number } | { id: number };
  done?: string;
};

/** Asks for a Note, and sends it with a new Claim or to an earlier one. */
function NoteDialog({
  open,
  onOpenChange,
  title,
  description,
  initialNote = "",
  submit,
  busy,
  method,
  body,
  done,
}: NoteDialogProps) {
  const router = useRouter();
  const [note, setNote] = useState(initialNote);
  // Until the page shows the result.
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await send(method, "/api/claims", { ...body, note });
      if (!result.ok) toast.error(result.error, { duration: 5000 });
      else if (done) toast.success(done);
      // Shows the new state, also when someone else was faster. After a
      // failure the window stays open, with what they typed.
      startTransition(() => {
        router.refresh();
        if (result.ok) onOpenChange(false);
      });
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="space-y-5">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="claim-note">Your note (optional)</Label>
            <Textarea
              id="claim-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={MAX_NOTE}
              placeholder="When can you pick it up? What would you use it for?"
              aria-describedby="claim-note-help"
              className="min-h-24 max-h-60"
            />
            <p
              id="claim-note-help"
              className="flex justify-between gap-4 text-xs text-muted-foreground"
            >
              Only the owner can read it.
              <span>
                {note.length}/{MAX_NOTE}
              </span>
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? busy : submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The button to claim an Item, which first offers to write a Note. */
export function SendClaim({ itemId }: { itemId: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} size="lg" className="w-full">
        Claim this item
      </Button>
      <NoteDialog
        open={open}
        onOpenChange={setOpen}
        title="Claim this item"
        description="A short note helps the owner choose."
        submit="Send claim"
        busy="Sending..."
        method="POST"
        body={{ item_id: itemId }}
      />
    </>
  );
}

type OwnNoteProps = {
  claimId: number;
  note: string | null;
  /** The Owner has not decided yet. */
  canEdit: boolean;
};

/** The user's Note on their own Claim. */
export function OwnNote({ claimId, note, canEdit }: OwnNoteProps) {
  const [open, setOpen] = useState(false);
  if (!note && !canEdit) return null;
  return (
    <div className="rounded-lg bg-secondary/50 p-4 text-sm">
      {note && (
        <>
          <p className="text-xs font-medium text-muted-foreground">Your note</p>
          <p className="mt-1 whitespace-pre-line break-words">{note}</p>
        </>
      )}
      {canEdit && (
        <>
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 not-first:mt-2"
            onClick={() => setOpen(true)}
          >
            <Pencil className="size-3.5" />
            {note ? "Edit note" : "Add a note for the owner"}
          </Button>
          <NoteDialog
            // Starts from the Note as it is now.
            key={note}
            open={open}
            onOpenChange={setOpen}
            title={note ? "Edit your note" : "Add a note"}
            description="You can change it until the owner decides."
            initialNote={note ?? ""}
            submit="Save note"
            busy="Saving..."
            method="PATCH"
            body={{ id: claimId }}
            done="Note saved"
          />
        </>
      )}
    </div>
  );
}
