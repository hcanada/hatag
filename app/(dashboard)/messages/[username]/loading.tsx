import { LoadingPage, Skeleton } from "@/components/layout/skeletons";

export default function Loading() {
  return (
    <LoadingPage className="max-w-3xl flex flex-col h-[calc(100dvh-4.5rem-1px)]">
      <div className="border-b border-border/60 py-4">
        <Skeleton className="h-7 w-44" />
      </div>
      <div className="flex-1 min-h-0 flex flex-col justify-end gap-3 py-4">
        <Skeleton className="h-9 w-1/2 rounded-2xl" />
        <Skeleton className="h-9 w-2/5 rounded-2xl self-end" />
        <Skeleton className="h-9 w-3/5 rounded-2xl" />
      </div>
      <div className="border-t border-border/60 py-3">
        <Skeleton className="h-10 w-full" />
      </div>
    </LoadingPage>
  );
}
