"use client";
import Wrapper from "@/components/layout/Wrapper";
import BackButton from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImageIcon, LoaderCircle, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { readError } from "@/lib/read-error";
import React, { useState } from "react";
import { toast } from "sonner";
import { findImageError, IMAGE_TYPES } from "@/lib/items/item-images";
import { preparePhotos } from "@/lib/items/prepare-photos";

const VALIDATION = {
  title: { min: 3, max: 100 },
  description: { min: 10, max: 1000 },
  category: { min: 2, max: 50 },
  city: { min: 2, max: 50 },
  barangay: { min: 2, max: 50 },
};

export default function Upload() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "",
    city: "",
    barangay: "",
  });

  const [files, setFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  // Handle file selection
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles: File[] = Array.from(e.currentTarget.files ?? []);
    e.currentTarget.value = ""; // Reset input for re-selection

    if (selectedFiles.length === 0) return;

    setPreparing(true);
    const prepared = await preparePhotos(selectedFiles, files.length);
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

  const handleRemoveFile = (index: number) => {
    // Remove file and its preview URL
    const updatedFiles = files.filter((_, i) => i !== index);
    const updatedPreviewUrls = previewUrls.filter((_, i) => i !== index);

    setFiles(updatedFiles);
    setPreviewUrls(updatedPreviewUrls);
  };

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { id, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [id]: value,
    }));
  };

  //###################//###################//###################//###################

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    // Field length validation

    if (
      form.title.length < VALIDATION.title.min ||
      form.title.length > VALIDATION.title.max
    ) {
      toast.warning(
        `Title must be ${VALIDATION.title.min}-${VALIDATION.title.max} characters`,
      );
      setLoading(false);
      return;
    }

    if (
      form.description.length < VALIDATION.description.min ||
      form.description.length > VALIDATION.description.max
    ) {
      toast.warning(
        `Description must be ${VALIDATION.description.min}-${VALIDATION.description.max} characters`,
      );
      setLoading(false);
      return;
    }

    if (
      form.category.length < VALIDATION.category.min ||
      form.category.length > VALIDATION.category.max
    ) {
      toast.warning(
        `Category must be ${VALIDATION.category.min}-${VALIDATION.category.max} characters`,
      );
      setLoading(false);
      return;
    }

    if (
      form.city.length < VALIDATION.city.min ||
      form.city.length > VALIDATION.city.max
    ) {
      toast.warning(
        `City must be ${VALIDATION.city.min}-${VALIDATION.city.max} characters`,
      );
      setLoading(false);
      return;
    }

    if (
      form.barangay.length < VALIDATION.barangay.min ||
      form.barangay.length > VALIDATION.barangay.max
    ) {
      toast.warning(
        `Barangay must be ${VALIDATION.barangay.min}-${VALIDATION.barangay.max} characters`,
      );
      setLoading(false);
      return;
    }

    const imageError = findImageError(files);
    if (imageError) {
      toast.warning(imageError);
      setLoading(false);
      return;
    }

    const requiredFields = [
      "title",
      "description",
      "category",
      "city",
      "barangay",
    ] as const;

    for (const field of requiredFields) {
      if (!form[field]?.toString().trim()) {
        toast.warning(
          `${field[0]?.toUpperCase() + field.slice(1)} is required`,
        );
        setLoading(false);
        return;
      }
    }

    const formData = new FormData();
    formData.append("title", form.title);
    formData.append("description", form.description);
    formData.append("category", form.category);
    formData.append("city", form.city);
    formData.append("barangay", form.barangay);
    files.forEach((file) => {
      formData.append("images", file);
    });

    const res = await fetch("/api/upload-item", {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      setLoading(false);
      toast.error(await readError(res));
      return;
    }

    const { id } = await res.json();
    toast.success("Item posted!");
    router.push(`/items/${id}`);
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

            <div className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="title"
                  className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
                >
                  Title
                </Label>
                <Textarea
                  id="title"
                  className="resize-none h-12 bg-card"
                  placeholder="e.g. Vintage wooden chair"
                  value={form.title}
                  onChange={handleFormChange}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="description"
                  className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
                >
                  Description
                </Label>
                <Textarea
                  id="description"
                  className="h-32 resize-none bg-card"
                  placeholder="Tell neighbors a little about it — condition, history, any quirks."
                  value={form.description}
                  onChange={handleFormChange}
                  required
                />
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label
                    htmlFor="category"
                    className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
                  >
                    Category
                  </Label>
                  <Textarea
                    id="category"
                    className="h-12 resize-none bg-card"
                    value={form.category}
                    onChange={handleFormChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="city"
                    className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
                  >
                    City
                  </Label>
                  <Textarea
                    id="city"
                    className="h-12 resize-none bg-card"
                    value={form.city}
                    onChange={handleFormChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="barangay"
                    className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
                  >
                    Barangay
                  </Label>
                  <Textarea
                    id="barangay"
                    className="h-12 resize-none bg-card"
                    value={form.barangay}
                    onChange={handleFormChange}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                  Photos
                </Label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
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
                  {previewUrls.length < 5 && (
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
              disabled={loading || preparing}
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
