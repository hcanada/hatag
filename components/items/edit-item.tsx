"use client";
import Wrapper from "@/components/layout/Wrapper";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Item } from "../types/item";
import { useRouter } from "next/navigation";
import {
  isCategory,
  validateItemFields,
  type ItemInput,
  type ItemInputErrors,
} from "@/lib/items/item-fields";
import { focusItemError } from "@/components/items/focus-field";
import ItemFields from "@/components/items/item-fields";
import PhotoPicker, { usePhotos } from "@/components/items/photo-picker";
import { send } from "@/lib/api/send";

export default function EditItemForm({ item }: { item: Item }) {
  const router = useRouter();
  const [original] = useState(() => ({
    title: item.title,
    description: item.description,
    // An Item saved before the fixed list may need a new choice.
    category: isCategory(item.category) ? item.category : "",
    city_code: item.city_code ?? "",
    barangay_code: item.barangay_code ?? "",
  }));

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<ItemInputErrors & { photos?: string }>({});
  const [form, setForm] = useState<ItemInput>({
    title: item.title,
    description: item.description,
    // An Item saved before the fixed list may need a new choice.
    category: isCategory(item.category) ? item.category : "",
    city_code: item.city_code ?? "",
    barangay_code: item.barangay_code ?? "",
  });

  const photos = usePhotos(item.images);

  const hasChanges =
    form.title !== original.title ||
    form.description !== original.description ||
    form.category !== original.category ||
    form.city_code !== original.city_code ||
    form.barangay_code !== original.barangay_code ||
    photos.hasChanges;

  const handleFieldChange = (name: keyof ItemInput, value: string) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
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
    photos.kept.forEach((existingFile) => {
      formData.append("existingImages", existingFile);
    });

    const result = await send("PATCH", `/api/edit-item/${item.id}`, formData);
    if (!result.ok) {
      setLoading(false);
      toast.error(result.error, { duration: 5000 });
      return;
    }
    toast.success("Item edited successfully");
    // Stays "Saving..." until the Item's page shows.
    router.push(`/items/${item.id}`);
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
            <PhotoPicker
              photos={photos}
              // Gone as soon as there is a photo.
              error={photos.urls.length === 0 ? errors.photos : undefined}
            />
          </div>

          <Button
            type="submit"
            disabled={loading || photos.isPreparing || !hasChanges}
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
