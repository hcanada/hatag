"use client";
import {
  loadBarangays,
  loadProvinces,
  type Place,
  type Province,
} from "@/lib/places/places";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const showError = (error: unknown) => {
  console.error("Loading the place list failed", error);
  toast.error("Could not load the list of places. Refresh the page.");
};

/** All provinces with their cities. Empty until loaded. */
export function useProvinces(): Province[] {
  const [provinces, setProvinces] = useState<Province[]>([]);
  useEffect(() => {
    loadProvinces().then(setProvinces, showError);
  }, []);
  return provinces;
}

/** The barangays of a city. Empty until loaded. */
export function useBarangays(cityCode: string): Place[] {
  const [loaded, setLoaded] = useState({ cityCode: "", list: [] as Place[] });
  useEffect(() => {
    if (!cityCode) return;
    let current = true;
    loadBarangays(cityCode).then((list) => {
      if (current) setLoaded({ cityCode, list });
    }, showError);
    return () => {
      current = false;
    };
  }, [cityCode]);
  return loaded.cityCode === cityCode ? loaded.list : [];
}
