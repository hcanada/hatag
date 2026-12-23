import Wrapper from "@/components/layout/Wrapper";
import { Button } from "@/components/ui/button";
import { PackageOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Wrapper className="flex flex-col items-center py-24 md:py-32 text-center">
      <div className="h-16 w-16 rounded-full bg-secondary/60 flex items-center justify-center mb-6">
        <PackageOpen className="text-muted-foreground" size={28} />
      </div>
      <h1 className="font-serif text-3xl md:text-4xl">
        We could not find this page
      </h1>
      <p className="mt-3 max-w-sm text-muted-foreground">
        The link may be wrong, or the item was deleted by its owner.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/items">Browse items</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </Wrapper>
  );
}
