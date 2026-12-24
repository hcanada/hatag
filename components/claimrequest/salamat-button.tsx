"use client";
import { Button } from "@/components/ui/button";
import { send } from "@/lib/api/send";
import { HeartHandshake } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

type SalamatButtonProps = {
  claimId: number;
  ownerName: string;
  /** Once for each Item, and it cannot be taken back. */
  saidSalamat: boolean;
};

/** Lets someone who received an Item thank its Owner. */
export default function SalamatButton({
  claimId,
  ownerName,
  saidSalamat,
}: SalamatButtonProps) {
  const router = useRouter();
  // Until the page shows the result.
  const [isPending, startTransition] = useTransition();

  if (saidSalamat) {
    return (
      <p className="flex items-center justify-center gap-2 py-2 text-sm text-primary">
        <HeartHandshake className="size-4" />
        You said salamat
      </p>
    );
  }

  const handleClick = () =>
    startTransition(async () => {
      const result = await send("POST", "/api/requestclaim", {
        id: claimId,
        action: "salamat",
      });
      if (result.ok) toast.success("Salamat sent");
      else toast.error(result.error, { duration: 5000 });
      startTransition(() => router.refresh());
    });

  return (
    <Button onClick={handleClick} disabled={isPending} className="w-full">
      <HeartHandshake className="size-4" />
      <span className="truncate">
        {isPending ? (
          "Sending..."
        ) : (
          <>
            Say salamat to <span className="capitalize">{ownerName}</span>
          </>
        )}
      </span>
    </Button>
  );
}
