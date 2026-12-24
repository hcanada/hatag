import Wrapper from "@/components/layout/Wrapper";
import { Skeleton } from "@/components/layout/skeletons";

export default function Loading() {
  return (
    <main>
      <Wrapper className="max-w-7xl py-8 md:py-12">
        <div className="space-y-3 mt-6">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-4 w-96" />
        </div>

        <Skeleton className="h-10 w-full rounded-lg mt-8" />

        <div className="mt-10 space-y-8">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-card rounded-lg overflow-hidden shadow-sm md:grid md:grid-cols-[16rem_1fr] lg:grid-cols-[20rem_1fr]"
            >
              <div>
                <Skeleton className="h-52 w-full rounded-none" />
                <div className="p-5 space-y-3">
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <div className="p-5 space-y-4">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-10 w-full max-w-md" />
              </div>
            </div>
          ))}
        </div>
      </Wrapper>
    </main>
  );
}
