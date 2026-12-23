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
import { usePathname } from "next/navigation";
type DialogAuthProps = {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
};

export default function DialogAuth({ open, setOpen }: DialogAuthProps) {
  const pathname = usePathname();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader className="space-y-3">
          <DialogTitle className="font-serif text-2xl leading-tight">
            Sign in to claim this item
          </DialogTitle>
          <DialogDescription>
            Join the neighborhood to send your claim to the owner.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-3 mt-2">
          <Button variant="outline" className="flex-1" asChild>
            <Link href={authPath("/signup", pathname)}>Create account</Link>
          </Button>
          <Button className="flex-1" asChild>
            <Link href={authPath("/login", pathname)}>Sign in</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
