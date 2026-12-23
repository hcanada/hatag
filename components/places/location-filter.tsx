"use client";
import SearchSelect from "@/components/places/search-select";
import { useProvinces } from "@/components/places/use-places";

type LocationFilterProps = {
  province: string;
  city: string;
  onChange: (place: { province: string; city: string }) => void;
  className: string;
};

/** The province and city filters of the Browse page. The city is optional. */
export default function LocationFilter({
  province,
  city,
  onChange,
  className,
}: LocationFilterProps) {
  const provinces = useProvinces();
  const cities = provinces.find(({ code }) => code === province)?.cities ?? [];

  return (
    <>
      <SearchSelect
        aria-label="Province"
        value={province}
        options={provinces}
        onChange={(code) => onChange({ province: code, city: "" })}
        placeholder="Province"
        className={className}
      />
      <SearchSelect
        aria-label="City or town"
        value={city}
        options={cities}
        onChange={(code) => onChange({ province, city: code })}
        placeholder="City"
        disabled={!province}
        className={className}
      />
    </>
  );
}
