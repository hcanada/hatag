import Wrapper from "@/components/layout/Wrapper";
import ChangePassword from "@/components/settings/change-password";
import DeleteAccount from "@/components/settings/delete-account";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/get-user-server";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser();

  return (
    <Wrapper className="max-w-xl py-8 md:py-12">
      <BackButton />
      <h1 className="mt-6 font-serif text-4xl md:text-5xl leading-tight">
        Settings
      </h1>

      <section className="mt-10 space-y-4">
        <h2 className="font-serif text-2xl">Account</h2>
        <div className="rounded-xl bg-secondary/50 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Email</p>
            <p className="break-words">{user.email}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Only you can see this.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/profile/edit">Edit profile</Link>
          </Button>
        </div>
      </section>

      <section className="mt-12 space-y-5">
        <div>
          <h2 className="font-serif text-2xl">Change password</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This logs you out on your other devices.
          </p>
        </div>
        <ChangePassword email={user.email ?? ""} />
      </section>

      <section className="mt-12 space-y-3">
        <h2 className="font-serif text-2xl">Your data</h2>
        <p className="text-sm text-muted-foreground">
          The{" "}
          <Link
            href="/privacy"
            className="text-primary underline underline-offset-4"
          >
            privacy policy
          </Link>{" "}
          explains what we keep and for how long. The{" "}
          <Link
            href="/terms"
            className="text-primary underline underline-offset-4"
          >
            terms
          </Link>{" "}
          are the rules for using Hatag.
        </p>
      </section>

      <section className="mt-12 space-y-5">
        <div>
          <h2 className="font-serif text-2xl">Delete account</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This deletes your profile, items and claims for good.
          </p>
        </div>
        <DeleteAccount email={user.email ?? ""} />
      </section>
    </Wrapper>
  );
}
