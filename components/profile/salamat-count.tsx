import { countSalamats, salamatText } from "@/lib/claims/salamat";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { HeartHandshake } from "lucide-react";

/** How many people thanked this Owner. Shows nothing until someone has. */
export default async function SalamatCount({
  ownerId,
  className,
}: {
  ownerId: string;
  className?: string;
}) {
  const text = salamatText(await countSalamats(await createClient(), ownerId));
  if (!text) return null;
  return (
    <p className={cn("flex items-center gap-1.5 text-primary", className)}>
      <HeartHandshake className="size-4 shrink-0" />
      {text}
    </p>
  );
}
