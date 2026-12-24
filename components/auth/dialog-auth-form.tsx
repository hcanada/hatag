import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "../ui/button";
import { authPath } from "@/lib/auth/safe-redirect";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
type DialogAuthProps = {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  /** What they were about to do. */
  reason: keyof typeof REASONS;
};

const REASONS = {
  claim: {
    title: "Sign in to claim this item",
    text: "Join the neighborhood to send your claim to the owner.",
  },
  save: {
    title: "Sign in to save items",
    text: "Join the neighborhood to keep a list of items you like. Only you can see it.",
  },
};

export default function DialogAuth({ open, setOpen, reason }: DialogAuthProps) {
  const query = useSearchParams().toString();
  const here = usePathname() + (query && `?${query}`);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader className="space-y-3">
          <DialogTitle className="font-serif text-2xl leading-tight">
            {REASONS[reason].title}
          </DialogTitle>
          <DialogDescription>{REASONS[reason].text}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-3 mt-2">
          <Button variant="outline" className="flex-1" asChild>
            <Link href={authPath("/signup", here)}>Create account</Link>
          </Button>
          <Button className="flex-1" asChild>
            <Link href={authPath("/login", here)}>Sign in</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
