"use client";
import SearchSelect from "@/components/places/search-select";
import { useBarangays, useProvinces } from "@/components/places/use-places";
import { FormField } from "@/components/items/form-field";
import type { ItemInput, ItemInputErrors } from "@/lib/items/item-fields";
import { provinceOf } from "@/lib/places/places";
import { useState } from "react";

type LocationPickerProps = {
  cityCode: string;
  barangayCode: string;
  errors: ItemInputErrors;
  onChange: (name: keyof ItemInput, value: string) => void;
};

/** Province, city and barangay: each choice narrows the next list. */
export default function LocationPicker({
  cityCode,
  barangayCode,
  errors,
  onChange,
}: LocationPickerProps) {
  const provinces = useProvinces();
  const barangays = useBarangays(cityCode);
  const [picked, setPicked] = useState("");

  // The city decides the province; `picked` is only for before one is chosen.
  const province =
    provinceOf(provinces, cityCode) ??
    provinces.find(({ code }) => code === picked);

  const setCity = (code: string) => {
    if (code === cityCode) return;
    onChange("city_code", code);
    onChange("barangay_code", "");
  };

  return (
    <div className="grid md:grid-cols-3 gap-4">
      <FormField name="province" label="Province">
        <SearchSelect
          id="province"
          value={province?.code ?? ""}
          options={provinces}
          onChange={(code) => {
            if (code === province?.code) return;
            setPicked(code);
            setCity("");
          }}
          placeholder="Choose a province"
          className="w-full h-12 bg-card"
        />
      </FormField>
      <FormField name="city_code" label="City or town" error={errors.city_code}>
        <SearchSelect
          id="city_code"
          value={cityCode}
          options={province?.cities ?? []}
          onChange={setCity}
          placeholder="Choose a city"
          disabled={!province}
          className="w-full h-12 bg-card"
          aria-invalid={!!errors.city_code}
          aria-describedby={errors.city_code && "city_code-error"}
        />
      </FormField>
      <FormField
        name="barangay_code"
        label="Barangay"
        error={errors.barangay_code}
      >
        <SearchSelect
          id="barangay_code"
          value={barangayCode}
          options={barangays}
          onChange={(code) => onChange("barangay_code", code)}
          placeholder="Choose a barangay"
          disabled={!cityCode}
          className="w-full h-12 bg-card"
          aria-invalid={!!errors.barangay_code}
          aria-describedby={errors.barangay_code && "barangay_code-error"}
        />
      </FormField>
    </div>
  );
}
