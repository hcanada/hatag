import {
  CardSkeletons,
  HeadingSkeleton,
  LoadingPage,
} from "@/components/layout/skeletons";

export default function Loading() {
  return (
    <LoadingPage className="max-w-7xl py-12 md:py-16">
      <HeadingSkeleton />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-10">
        <CardSkeletons />
      </div>
    </LoadingPage>
  );
}
