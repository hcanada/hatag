import Browse from "@/components/dashboard/BrowseItems";
import Homepage from "@/components/dashboard/Homepage";
import Sharing from "@/components/dashboard/SharingWorks";
import {
  CardSkeletons,
  HeadingSkeleton,
  LoadingPage,
} from "@/components/layout/skeletons";
import { Suspense } from "react";

function BrowseLoading() {
  return (
    <LoadingPage className="py-20 md:py-28">
      <HeadingSkeleton />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-12">
        <CardSkeletons count={3} />
      </div>
    </LoadingPage>
  );
}

export default function Home() {
  return (
    <>
      <Homepage />
      <Sharing />
      <Suspense fallback={<BrowseLoading />}>
        <Browse />
      </Suspense>
    </>
  );
}
