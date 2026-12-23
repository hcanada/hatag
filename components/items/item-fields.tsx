"use client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  CATEGORIES,
  type ItemFieldErrors,
  type ItemFields as Fields,
} from "@/lib/items/item-fields";
import type { ReactNode } from "react";

type ItemFieldsProps = {
  values: Fields;
  errors: ItemFieldErrors;
  onChange: (name: keyof Fields, value: string) => void;
};

/** The text fields of the upload and edit forms. */
export default function ItemFields({
  values,
  errors,
  onChange,
}: ItemFieldsProps) {
  const control = (name: keyof Fields) => ({
    id: name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const text = (name: keyof Fields) => ({
    ...control(name),
    value: values[name],
    onChange: (e: { target: { value: string } }) =>
      onChange(name, e.target.value),
  });

  return (
    <>
      <FormField name="title" label="Title" error={errors.title}>
        <Input
          {...text("title")}
          className="h-12 bg-card"
          placeholder="e.g. Vintage wooden chair"
        />
      </FormField>

      <FormField
        name="description"
        label="Description"
        error={errors.description}
      >
        <Textarea
          {...text("description")}
          className="h-32 resize-none bg-card"
          placeholder="Tell neighbors a little about it — condition, history, any quirks."
        />
      </FormField>

      <FormField name="category" label="Category" error={errors.category}>
        <Select
          value={values.category}
          onValueChange={(value) => onChange("category", value)}
        >
          <SelectTrigger
            {...control("category")}
            className="w-full bg-card data-[size=default]:h-12"
          >
            <SelectValue placeholder="Choose a category" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map(({ code, label }) => (
              <SelectItem key={code} value={code}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>

      <div className="grid md:grid-cols-2 gap-4">
        <FormField name="city" label="City" error={errors.city}>
          <Input {...text("city")} className="h-12 bg-card" />
        </FormField>
        <FormField name="barangay" label="Barangay" error={errors.barangay}>
          <Input {...text("barangay")} className="h-12 bg-card" />
        </FormField>
      </div>
    </>
  );
}

function FormField({
  name,
  label,
  error,
  children,
}: {
  name: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label
        htmlFor={name}
        className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
      >
        {label}
      </Label>
      {children}
      {error && (
        <p id={`${name}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
