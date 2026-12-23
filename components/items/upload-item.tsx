"use client";
import Wrapper from "@/components/layout/Wrapper";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { send } from "@/lib/api/send";
import React, { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import {
  validateItemFields,
  type ItemInput,
  type ItemInputErrors,
} from "@/lib/items/item-fields";
import { focusItemError } from "@/components/items/focus-field";
import ItemFields from "@/components/items/item-fields";
import {
  clearDrafts,
  EMPTY_ITEM,
  parseDraft,
  readDraft,
  saveDraft,
} from "@/lib/items/item-draft";
import PhotoPicker, { usePhotos } from "@/components/items/photo-picker";

/** The form to post a new Item. */
export default function UploadItemForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<ItemInputErrors & { photos?: string }>({});
  // Null until the user changes something. The draft can only be read in the
  // browser, so the server renders an empty form first.
  const [typed, setTyped] = useState<ItemInput | null>(null);
  const draft = parseDraft(
    useSyncExternalStore(
      () => () => {},
      () => readDraft(userId),
      () => null,
    ),
  );
  const form = typed ?? draft ?? EMPTY_ITEM;
  const [isRestored, setRestored] = useState(false);
  const photos = usePhotos();

  useEffect(() => {
    if (typed) saveDraft(userId, typed);
  }, [typed, userId]);

  const handleFieldChange = (name: keyof ItemInput, value: string) => {
    if (!typed && draft) setRestored(true);
    setTyped((before) => ({ ...(before ?? form), [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const startOver = () => {
    setTyped(EMPTY_ITEM);
    setRestored(false);
    setErrors({});
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    const checked = await validateItemFields(form);
    const photoError = photos.findError() ?? undefined;
    if (!checked.ok || photoError) {
      const found = { ...(!checked.ok && checked.errors), photos: photoError };
      setErrors(found);
      toast.warning(checked.ok ? photoError : checked.error);
      focusItemError(found);
      setLoading(false);
      return;
    }

    const formData = new FormData();
    for (const [name, value] of Object.entries(form)) {
      formData.append(name, value);
    }
    photos.files.forEach((file) => {
      formData.append("images", file);
    });

    const result = await send<{ id: number }>(
      "POST",
      "/api/upload-item",
      formData,
    );
    if (!result.ok) {
      setLoading(false);
      toast.error(result.error, { duration: 5000 });
      return;
    }

    clearDrafts();
    toast.success("Item posted!");
    // Stays "Posting..." until the Item's page shows.
    router.push(`/items/${result.data.id}`);
  }

  return (
    <main>
      <Wrapper className="max-w-6xl py-8 md:py-12">
        <BackButton />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 mt-6">
          <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-8">
            <header className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-primary" />
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
                  Share something
                </p>
              </div>
              <h1 className="font-serif text-4xl md:text-5xl leading-tight">
                Post an item
              </h1>
              <p className="text-muted-foreground">
                A few good photos and a short story go a long way.
              </p>
            </header>

            {(isRestored || (!typed && draft)) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-secondary/50 p-4 text-sm">
                <p>
                  We kept what you typed last time. Please add the photos again.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={startOver}
                >
                  Start over
                </Button>
              </div>
            )}

            <div className="space-y-5">
              <ItemFields
                values={form}
                errors={errors}
                onChange={handleFieldChange}
              />

              <PhotoPicker
                photos={photos}
                // Gone as soon as there is a photo.
                error={photos.urls.length === 0 ? errors.photos : undefined}
              />
            </div>

            <Button
              type="submit"
              disabled={loading || photos.isPreparing}
              size="lg"
              className="w-full sm:w-auto"
            >
              {loading ? (
                <>
                  <LoaderCircle className="animate-spin" /> Posting...
                </>
              ) : (
                "Post item"
              )}
            </Button>
          </form>

          <aside className="lg:col-span-5 lg:sticky lg:top-28 self-start space-y-6">
            <div className="rounded-xl bg-secondary/50 p-6 space-y-4">
              <div className="flex items-center gap-3">
                <span className="h-px w-6 bg-primary" />
                <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-primary">
                  A few tips
                </p>
              </div>
              <h2 className="font-serif text-2xl leading-tight">
                What makes a good post
              </h2>
              <ul className="text-sm text-muted-foreground space-y-3 leading-relaxed">
                <li>
                  <strong className="text-foreground">Natural light.</strong>{" "}
                  Take photos near a window so neighbors can see true colors.
                </li>
                <li>
                  <strong className="text-foreground">Honest condition.</strong>{" "}
                  Mention any scratches or quirks. Trust beats surprises.
                </li>
                <li>
                  <strong className="text-foreground">Pickup details.</strong>{" "}
                  Note when and where you&apos;d like to meet up.
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </Wrapper>
    </main>
  );
}
