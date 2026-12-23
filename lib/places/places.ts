// Philippine provinces, cities and barangays, for the Item forms, the route
// handlers and the browse filter. The data is built by scripts/build-places.mjs.
// It is large, so it is loaded only when needed, one province at a time.

export type Place = { code: string; name: string };
export type Province = Place & { cities: Place[] };

/** The location columns of an Item. */
export type ItemLocation = {
  province: string;
  province_code: string;
  city: string;
  city_code: string;
  barangay: string;
  barangay_code: string;
};

export async function loadProvinces(): Promise<Province[]> {
  return (await import("./data/provinces.json")).default;
}

/** The province that has this city, if any. */
export function provinceOf(
  provinces: Province[],
  cityCode: string,
): Province | undefined {
  return provinces.find((province) =>
    province.cities.some((city) => city.code === cityCode),
  );
}

export async function loadBarangays(cityCode: string): Promise<Place[]> {
  const province = provinceOf(await loadProvinces(), cityCode);
  if (!province) return [];
  const file = await import(`./data/barangays/${province.code}.json`);
  const byCity: Record<string, [code: string, name: string][]> = file.default;
  return byCity[cityCode].map(([code, name]) => ({ code, name }));
}

/** Looks up the names for a city and barangay. Null unless they belong together. */
export async function findLocation(
  cityCode: string,
  barangayCode: string,
): Promise<ItemLocation | null> {
  const province = provinceOf(await loadProvinces(), cityCode);
  const city = province?.cities.find(({ code }) => code === cityCode);
  const barangay = (await loadBarangays(cityCode)).find(
    ({ code }) => code === barangayCode,
  );
  if (!province || !city || !barangay) return null;

  return {
    province: province.name,
    province_code: province.code,
    city: city.name,
    city_code: city.code,
    barangay: barangay.name,
    barangay_code: barangay.code,
  };
}
