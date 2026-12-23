"use client";
import { findImageError, IMAGE_TYPES, MAX_IMAGES } from "@/lib/items/item-images";
import { preparePhotos } from "@/lib/items/prepare-photos";
import { cn } from "@/lib/utils";
import { ImageIcon, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type AddedPhoto = { file: File; url: string };

/** The photos of the upload and edit forms. `saved` are the Item's URLs now. */
export function usePhotos(saved: string[] = []) {
  const [kept, setKept] = useState(saved);
  const [added, setAdded] = useState<AddedPhoto[]>([]);
  const [isPreparing, setPreparing] = useState(false);
  const files = added.map(({ file }) => file);

  const add = async (picked: File[]) => {
    if (picked.length === 0 || isPreparing) return;
    setPreparing(true);
    const prepared = await preparePhotos(picked, kept.length + added.length);
    setPreparing(false);
    if (!prepared.ok) {
      toast.error(prepared.error);
      return;
    }
    const photos = prepared.photos.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }));
    setAdded((all) => [...all, ...photos]);
  };

  const remove = (url: string) => {
    setKept((all) => all.filter((photo) => photo !== url));
    setAdded((all) => all.filter((photo) => photo.url !== url));
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
  };

  return {
    kept,
    files,
    /** In the order of the Item's page. */
    urls: [...kept, ...added.map(({ url }) => url)],
    isPreparing,
    hasChanges: added.length > 0 || kept.length !== saved.length,
    findError: () => findImageError(files, kept.length),
    add,
    remove,
  };
}

type PhotoPickerProps = {
  photos: ReturnType<typeof usePhotos>;
  error?: string;
};

/** Shows the photos, and takes more by button or by dropping them on the page. */
export default function PhotoPicker({ photos, error }: PhotoPickerProps) {
  const { urls, isPreparing, add, remove } = photos;
  const [isDragging, setDragging] = useState(false);
  const latestAdd = useRef(add);
  useEffect(() => {
    latestAdd.current = add;
  });

  // The whole page takes them: next to the box, the browser would open the
  // photo instead, and the form would be gone.
  useEffect(() => {
    const hasFiles = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files") ?? false;
    const handleOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(true);
    };
    const handleLeave = (event: DragEvent) => {
      // Null when it leaves the window, not just an element.
      if (event.relatedTarget === null) setDragging(false);
    };
    const handleDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      latestAdd.current(Array.from(event.dataTransfer?.files ?? []));
    };
    window.addEventListener("dragover", handleOver);
    window.addEventListener("dragleave", handleLeave);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("dragover", handleOver);
      window.removeEventListener("dragleave", handleLeave);
      window.removeEventListener("drop", handleDrop);
    };
  }, []);

  return (
    <div className="space-y-2">
      <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
        Photos
      </p>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
        {urls.map((url, index) => (
          <div
            key={url}
            className="relative aspect-square rounded-lg overflow-hidden bg-muted ring-1 ring-border/40"
          >
            <Image
              src={url}
              alt=""
              fill
              sizes="(max-width: 640px) 33vw, 20vw"
              className="object-cover"
              unoptimized={url.startsWith("blob:")}
            />
            {index === 0 && (
              <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-[11px] font-medium text-white">
                Main photo
              </span>
            )}
            <button
              type="button"
              onClick={() => remove(url)}
              aria-label={`Remove photo ${index + 1}`}
              className="absolute top-1 right-1 p-1.5 rounded-full bg-destructive text-white shadow-sm"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        {urls.length < MAX_IMAGES && (
          <label
            className={cn(
              "aspect-square rounded-lg border-2 border-dashed border-border hover:border-primary hover:bg-primary/5 cursor-pointer flex flex-col items-center justify-center transition-colors gap-1 p-1 text-center focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
              isDragging && "border-primary bg-primary/10",
              error && "border-destructive",
            )}
          >
            <ImageIcon className="h-6 w-6 text-muted-foreground" />
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {isPreparing
                ? "Preparing..."
                : isDragging
                  ? "Drop here"
                  : "Add photo"}
            </span>
            <input
              id="photos"
              type="file"
              accept={IMAGE_TYPES}
              multiple
              disabled={isPreparing}
              onChange={({ currentTarget }) => {
                const picked = Array.from(currentTarget.files ?? []);
                // So that the same photo can be picked again.
                currentTarget.value = "";
                add(picked);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "photos-error" : "photos-hint"}
              className="sr-only"
            />
          </label>
        )}
      </div>
      {error ? (
        <p id="photos-error" className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        <p id="photos-hint" className="text-xs text-muted-foreground">
          Up to {MAX_IMAGES}. The first one shows in the lists.
          <span className="hidden md:inline"> You can drag them in.</span>
        </p>
      )}
    </div>
  );
}
