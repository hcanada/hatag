"use client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "./button";

type BackButtonProps = {
  /** Where it leads when the user came from another site, or a shared link. */
  fallback?: string;
};

/** Goes back to the page before, with its filters and scroll position. */
export default function BackButton({ fallback = "/" }: BackButtonProps) {
  const router = useRouter();

  const handleClick = (event: React.MouseEvent) => {
    // Only counts pages of this site. Browsers without it use the link.
    const history = (window as { navigation?: { canGoBack: boolean } })
      .navigation;
    if (!history?.canGoBack) return;
    event.preventDefault();
    router.back();
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 text-muted-foreground"
      asChild
    >
      <Link href={fallback} onClick={handleClick}>
        <ArrowLeft className="size-4" />
        Back
      </Link>
    </Button>
  );
}
