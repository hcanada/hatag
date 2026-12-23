"use client";
import { Button } from "@/components/ui/button";
import { Share2 } from "lucide-react";
import { toast } from "sonner";

/** Opens the share menu of a phone, or copies the link on a computer. */
export default function ShareButton({
  itemId,
  title,
}: {
  itemId: number;
  title: string;
}) {
  const handleShare = async () => {
    const url = `${window.location.origin}/items/${itemId}`;
    const isPhone = window.matchMedia("(pointer: coarse)").matches;
    if (isPhone && navigator.share) {
      // It also fails when the user closes the menu, which is fine.
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link. Copy it from the address bar.");
    }
  };

  return (
    <Button variant="outline" className="w-full" onClick={handleShare}>
      <Share2 className="h-4 w-4" />
      Share
    </Button>
  );
}
