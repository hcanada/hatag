import ItemsList from "@/components/items/items-list";
import LoadError from "@/components/layout/load-error";
import Wrapper from "@/components/layout/Wrapper";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/get-user-server";
import { loadSavedItems } from "@/lib/items/saved-items";
import { createClient } from "@/lib/supabase/server";
import { Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Saved items" };

export default async function Saved() {
  const user = await requireUser();
  const items = await loadSavedItems(await createClient(), user.id);

  return (
    <main>
      <Wrapper className="max-w-7xl py-8 md:py-12">
        <BackButton />
        <div className="mt-6 space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-primary" />
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              For later
            </p>
          </div>
          <h1 className="font-serif text-4xl md:text-5xl leading-tight">
            Saved items
          </h1>
          <p className="text-muted-foreground">
            Only you can see this list. Saving an item does not claim it.
          </p>
        </div>

        {!items && <LoadError />}

        {items && items.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center mt-10">
            <div className="h-16 w-16 rounded-full bg-secondary/60 flex items-center justify-center mb-5">
              <Heart className="text-muted-foreground" size={28} />
            </div>
            <h2 className="font-serif text-2xl">Nothing saved yet</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-6 max-w-sm">
              Tap the heart on an item to keep it here.
            </p>
            <Button asChild>
              <Link href="/items">Browse items</Link>
            </Button>
          </div>
        )}

        {items && items.length > 0 && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mt-10">
            <ItemsList data={items} />
          </div>
        )}
      </Wrapper>
    </main>
  );
}
