import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

type PageLinksProps = {
  page: number;
  hasNext: boolean;
  /** The filters in the URL, which stay the same on every page. */
  filters: Record<string, string | undefined>;
};

/** Previous and next, for the Browse page. Shows nothing for a single page. */
export default function PageLinks({ page, hasNext, filters }: PageLinksProps) {
  if (page === 1 && !hasNext) return null;

  const href = (target: number) => {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(filters)) {
      if (value) params.set(name, value);
    }
    if (target > 1) params.set("page", String(target));
    return `/items?${params}`;
  };

  return (
    <nav aria-label="Pages" className="flex items-center justify-between pb-10">
      {page > 1 ? (
        <Button variant="outline" asChild>
          <Link href={href(page - 1)}>
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Link>
        </Button>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted-foreground">Page {page}</span>
      {hasNext ? (
        <Button variant="outline" asChild>
          <Link href={href(page + 1)}>
            Next
            <ChevronRight className="h-4 w-4" />
          </Link>
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
