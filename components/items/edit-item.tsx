"use client";
import Wrapper from "@/components/layout/Wrapper";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageIcon, LoaderCircle, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import { Item } from "../types/item";
import { useRouter } from "next/navigation";
import { findImageError, IMAGE_TYPES } from "@/lib/items/item-images";
import { preparePhotos } from "@/lib/items/prepare-photos";
import {
  isCategory,
  validateItemFields,
  type ItemInput,
  type ItemInputErrors,
} from "@/lib/items/item-fields";
import ItemFields from "@/components/items/item-fields";
import { readError } from "@/lib/read-error";

export default function EditItemForm({ item }: { item: Item }) {
  const router = useRouter();
  const [original] = useState(() => ({
    title: item.title,
    description: item.description,
    // An Item saved before the fixed list may need a new choice.
    category: isCategory(item.category) ? item.category : "",
    city_code: item.city_code ?? "",
    barangay_code: item.barangay_code ?? "",
    images: item.images,
  }));

  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [errors, setErrors] = useState<ItemInputErrors>({});
  const [form, setForm] = useState<ItemInput>({
    title: item.title,
    description: item.description,
    // An Item saved before the fixed list may need a new choice.
    category: isCategory(item.category) ? item.category : "",
    city_code: item.city_code ?? "",
    barangay_code: item.barangay_code ?? "",
  });

  const [existingImages, setExistingImages] = useState<string[]>(
    item.images, // array of URLs
  );
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  function arraysEqual(a: string[], b: string[]) {
    if (a.length !== b.length) return false;
    return a.every((val, index) => val === b[index]);
  }

  const hasChanges =
    form.title !== original.title ||
    form.description !== original.description ||
    form.category !== original.category ||
    form.city_code !== original.city_code ||
    form.barangay_code !== original.barangay_code ||
    !arraysEqual(existingImages, original.images) ||
    files.length > 0;

  // Handle file selection
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles: File[] = Array.from(e.currentTarget.files ?? []);
    e.currentTarget.value = ""; // Reset input for re-selection

    if (selectedFiles.length === 0) return;

    setPreparing(true);
    const prepared = await preparePhotos(
      selectedFiles,
      existingImages.length + files.length,
    );
    setPreparing(false);
    if (!prepared.ok) {
      toast.error(prepared.error);
      return;
    }

    // Add to existing files (instead of replacing)
    setFiles((prev) => [...prev, ...prepared.photos]);

    const newPreviewUrls = prepared.photos.map((file) =>
      URL.createObjectURL(file),
    );
    setPreviewUrls((prev) => [...prev, ...newPreviewUrls]);
  };

  const handleRemoveExisting = (url: string) => {
    setExistingImages((prev) => prev.filter((img) => img !== url));
  };
  const handleRemoveFile = (index: number) => {
    // Remove file and its preview URL
    const updatedFiles = files.filter((_, i) => i !== index);
    const updatedPreviewUrls = previewUrls.filter((_, i) => i !== index);

    setFiles(updatedFiles);
    setPreviewUrls(updatedPreviewUrls);
  };

  const handleFieldChange = (name: keyof ItemInput, value: string) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    const checked = await validateItemFields(form);
    if (!checked.ok) {
      setErrors(checked.errors);
      toast.warning(checked.error);
      setLoading(false);
      return;
    }

    const imageError = findImageError(files, existingImages.length);
    if (imageError) {
      toast.warning(imageError);
      setLoading(false);
      return;
    }

    const formData = new FormData();
    for (const [name, value] of Object.entries(form)) {
      formData.append(name, value);
    }
    files.forEach((file) => {
      formData.append("images", file);
    });
    existingImages.forEach((existingFile) => {
      formData.append("existingImages", existingFile);
    });

    const res = await fetch(`/api/edit-item/${item.id}`, {
      method: "PATCH",
      body: formData,
    });
    if (res.ok) {
      toast.success("Item edited successfully");
      setLoading(false);
      router.push(`/items/${item.id}`);
    } else {
      toast.error(await readError(res), {
        duration: 5000,
      });
      setLoading(false);
      return;
    }
  }

  return (
    <main>
      <Wrapper className="max-w-3xl py-8 md:py-12">
        <BackButton />
        <form onSubmit={handleSubmit} className="space-y-8 mt-6">
          <header className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-primary" />
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
                Revisions
              </p>
            </div>
            <h1 className="font-serif text-4xl md:text-5xl leading-tight">
              Edit item
            </h1>
          </header>

          <div className="space-y-5">
            <ItemFields
              values={form}
              errors={errors}
              onChange={handleFieldChange}
              oldLocation={
                item.city_code ? undefined : `${item.barangay}, ${item.city}`
              }
            />
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Photos
              </Label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                {existingImages.map((img, index) => (
                  <div
                    key={index}
                    className="relative aspect-square rounded-lg overflow-hidden bg-muted ring-1 ring-border/40"
                  >
                    <Image
                      src={img}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 33vw, 20vw"
                      className="object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveExisting(img)}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-destructive text-destructive-foreground shadow-sm z-10"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {previewUrls.map((img, index) => (
                  <div
                    key={index}
                    className="relative aspect-square rounded-lg overflow-hidden bg-muted ring-1 ring-border/40"
                  >
                    <Image
                      src={img}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 33vw, 20vw"
                      className="object-cover"
                      unoptimized
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(index)}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-destructive text-destructive-foreground shadow-sm z-10"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {existingImages.length + previewUrls.length < 5 && (
                  <label className="aspect-square rounded-lg border-2 border-dashed border-border hover:border-primary hover:bg-primary/5 cursor-pointer flex flex-col items-center justify-center transition-colors gap-1">
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {preparing ? "Preparing..." : "Add photo"}
                    </span>
                    <Input
                      type="file"
                      accept={IMAGE_TYPES}
                      multiple
                      disabled={preparing}
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading || preparing || !hasChanges}
            size="lg"
            className="w-full sm:w-auto"
          >
            {loading ? (
              <>
                <LoaderCircle className="animate-spin" /> Saving...
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </form>
      </Wrapper>
    </main>
  );
}
