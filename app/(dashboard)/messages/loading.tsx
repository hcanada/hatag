import { LoadingPage, Skeleton } from "@/components/layout/skeletons";

export default function Loading() {
  return (
    <LoadingPage className="max-w-3xl py-8 md:py-12">
      <Skeleton className="h-12 w-56" />
      <div className="mt-8 divide-y divide-border/60">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex items-center gap-4 px-2 py-4">
            <Skeleton className="size-12 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          </div>
        ))}
      </div>
    </LoadingPage>
  );
}
