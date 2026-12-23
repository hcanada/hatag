import {
  CardSkeletons,
  LoadingPage,
  Skeleton,
} from "@/components/layout/skeletons";

export default function Loading() {
  return (
    <LoadingPage className="max-w-7xl py-10 md:py-16">
      <div className="flex flex-col md:flex-row items-center gap-8 pb-10 border-b border-border/60">
        <Skeleton className="size-28 md:size-40 rounded-full" />
        <div className="flex flex-col items-center md:items-start gap-3">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-12">
        <CardSkeletons count={3} />
      </div>
    </LoadingPage>
  );
}
