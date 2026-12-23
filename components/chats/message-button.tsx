import { Button } from "@/components/ui/button";
import { chatPath } from "@/lib/chats/chats";
import { MessageCircle } from "lucide-react";
import Link from "next/link";

type MessageButtonProps = {
  username: string | null;
  /** The Item the Chat will be about. */
  itemId?: number;
  className?: string;
};

/** Opens the Chat with someone. */
export default function MessageButton({
  username,
  itemId,
  className,
}: MessageButtonProps) {
  if (!username) return null;
  return (
    <Button variant="outline" className={className} asChild>
      <Link href={chatPath(username, itemId)}>
        <MessageCircle className="h-4 w-4" />
        Message
      </Link>
    </Button>
  );
}
