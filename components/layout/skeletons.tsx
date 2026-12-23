import Wrapper from "@/components/layout/Wrapper";
import { Skeleton as Shape } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

// Grey shapes for the loading.tsx files. They follow the layout of the pages,
// so that little moves when the page arrives.

/** The ui one is green here, which looks like a success message. */
export function Skeleton({ className }: { className: string }) {
  return <Shape className={cn("bg-secondary", className)} />;
}

/** The frame of a page that is loading. Says so to a screen reader. */
export function LoadingPage({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <Wrapper className={className}>
      <p role="status" className="sr-only">
        Loading
      </p>
      {children}
    </Wrapper>
  );
}

export function HeadingSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-12 w-72 max-w-full" />
    </div>
  );
}

/** Cards with a photo, as on Browse. The parent is the grid. */
export function CardSkeletons({ count = 6 }: { count?: number }) {
  return Array.from({ length: count }, (_, index) => (
    <div key={index} className="bg-card rounded-lg overflow-hidden shadow-sm">
      <Skeleton className="h-64 md:h-72 w-full rounded-none" />
      <div className="p-5 space-y-3">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-3 w-40" />
      </div>
    </div>
  ));
}

/** A narrow page with a few fields, such as Settings. */
export function FormPageSkeleton() {
  return (
    <LoadingPage className="max-w-xl py-8 md:py-12">
      <Skeleton className="mt-6 h-12 w-56" />
      <div className="mt-10 space-y-6">
        {[0, 1, 2].map((index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
        <Skeleton className="h-10 w-32" />
      </div>
    </LoadingPage>
  );
}
