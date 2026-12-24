"use client";
import DialogAuth from "@/components/auth/dialog-auth-form";
import { send } from "@/lib/api/send";
import { cn } from "@/lib/utils";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

type SaveButtonProps = {
  itemId: number;
  title: string;
  isSaved: boolean;
  isLoggedIn: boolean;
  /** Where it goes on the photo. */
  className?: string;
};

/** The heart on a photo. Saves an Item for later, only for this user. */
export default function SaveButton({
  itemId,
  title,
  isSaved,
  isLoggedIn,
  className,
}: SaveButtonProps) {
  const router = useRouter();
  const [askLogin, setAskLogin] = useState(false);
  const [isPending, startTransition] = useTransition();
  // Shows the result at once, and goes back if it fails.
  const [saved, setSaved] = useOptimistic(isSaved);

  const handleClick = () => {
    if (!isLoggedIn) {
      setAskLogin(true);
      return;
    }
    // Not `disabled`, which would take the keyboard focus away.
    if (isPending) return;
    startTransition(async () => {
      setSaved(!saved);
      const result = await send(saved ? "DELETE" : "POST", "/api/saved", {
        item_id: itemId,
      });
      if (!result.ok) toast.error(result.error, { duration: 5000 });
      startTransition(() => router.refresh());
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        aria-label={`Save ${title}`}
        className={cn(
          "absolute flex size-11 items-center justify-center rounded-full border border-border/40 bg-background/80 text-foreground backdrop-blur-md outline-none transition-colors hover:bg-background focus-visible:ring-[3px] focus-visible:ring-ring",
          className,
        )}
      >
        <Heart
          className={cn("size-5", saved && "fill-rose-600 text-rose-600")}
        />
      </button>
      {askLogin && <DialogAuth open setOpen={setAskLogin} reason="save" />}
    </>
  );
}
