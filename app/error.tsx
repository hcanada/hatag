"use client";
import Wrapper from "@/components/layout/Wrapper";
import { Button } from "@/components/ui/button";
import { CloudOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

/** Shown instead of a page that crashed. The NavBar stays. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();
  useEffect(() => console.error(error), [error]);

  const retry = () =>
    startRetry(() => {
      // Loads the data again; reset alone would show the same failure.
      router.refresh();
      reset();
    });

  return (
    <Wrapper className="flex flex-col items-center py-24 md:py-32 text-center">
      <div className="h-16 w-16 rounded-full bg-secondary/60 flex items-center justify-center mb-6">
        <CloudOff className="text-muted-foreground" size={28} />
      </div>
      <h1 className="font-serif text-3xl md:text-4xl">Something went wrong</h1>
      <p className="mt-3 max-w-sm text-muted-foreground">
        We could not show this page. Check your connection and try again.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={retry} disabled={isRetrying}>
          {isRetrying ? "Trying..." : "Try again"}
        </Button>
        <Button variant="outline" asChild>
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </Wrapper>
  );
}
