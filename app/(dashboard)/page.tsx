import Browse from "@/components/dashboard/BrowseItems";
import Homepage from "@/components/dashboard/Homepage";
import MemberHome from "@/components/dashboard/member-home";
import Sharing from "@/components/dashboard/SharingWorks";
import {
  CardSkeletons,
  HeadingSkeleton,
  LoadingPage,
} from "@/components/layout/skeletons";
import { getCurrentUser } from "@/lib/auth/get-user-server";
import { Suspense } from "react";

export default function Home() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeForViewer />
    </Suspense>
  );
}

async function HomeForViewer() {
  const user = await getCurrentUser();
  if (user) return <MemberHome userId={user.id} />;
  return (
    <>
      <Homepage />
      <Browse />
      <Sharing />
    </>
  );
}

function HomeLoading() {
  return (
    <LoadingPage className="max-w-7xl py-8 md:py-12">
      <HeadingSkeleton />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-8">
        <CardSkeletons />
      </div>
    </LoadingPage>
  );
}
