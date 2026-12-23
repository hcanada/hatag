"use client";
import { FormField } from "@/components/items/form-field";
import LocationPicker from "@/components/places/location-picker";
import { Input } from "@/components/ui/input";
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
  type ItemInput,
  type ItemInputErrors,
} from "@/lib/items/item-fields";

type ItemFieldsProps = {
  values: ItemInput;
  errors: ItemInputErrors;
  onChange: (name: keyof ItemInput, value: string) => void;
  /** The place of an Item saved before places had codes. */
  oldLocation?: string;
};

/** The fields of the upload and edit forms, except the photos. */
export default function ItemFields({
  values,
  errors,
  onChange,
  oldLocation,
}: ItemFieldsProps) {
  const control = (name: keyof ItemInput) => ({
    id: name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const text = (name: keyof ItemInput) => ({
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

      <div className="space-y-2">
        <LocationPicker
          cityCode={values.city_code}
          barangayCode={values.barangay_code}
          errors={errors}
          onChange={onChange}
        />
        {oldLocation && !values.barangay_code && (
          <p className="text-sm text-muted-foreground">
            Your item says {oldLocation}. Please choose it from the lists.
          </p>
        )}
      </div>
    </>
  );
}
