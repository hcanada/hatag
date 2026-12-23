import { Button } from "@/components/ui/button";
import { chatPath } from "@/lib/chats/chats";
import { MessageCircle } from "lucide-react";
import Link from "next/link";

type MessageButtonProps = {
  username: string | null;
  /** The Item the Chat will be about. */
  itemId?: number;
  className?: string;
  /** Stands out, for when writing is the next thing to do. */
  isNextStep?: boolean;
};

/** Opens the Chat with someone. */
export default function MessageButton({
  username,
  itemId,
  className,
  isNextStep = false,
}: MessageButtonProps) {
  if (!username) return null;
  return (
    <Button
      variant={isNextStep ? "default" : "outline"}
      className={className}
      asChild
    >
      <Link href={chatPath(username, itemId)}>
        <MessageCircle className="h-4 w-4" />
        Message
      </Link>
    </Button>
  );
}
