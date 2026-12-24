import { describe, expect, it } from "vitest";
import { findLocation, loadBarangays, loadProvinces, provinceOf } from "./places";

const QUEZON_CITY = "1381300000";
const COMMONWEALTH = "1381300022";

describe("the place data", () => {
  it("has every province, and barangays for every city", async () => {
    const provinces = await loadProvinces();
    expect(provinces).toHaveLength(84);
    const cities = provinces.flatMap((province) => province.cities);
    expect(cities).toHaveLength(1642);
    expect(new Set(cities.map(({ code }) => code)).size).toBe(1642);
    for (const { code } of cities) {
      expect((await loadBarangays(code)).length, code).toBeGreaterThan(0);
    }
    // It reads every place file, which takes a while on a busy computer.
  }, 30_000);

  // The source data puts these under the wrong province.
  it.each([
    ["Quezon City", "Metro Manila"],
    ["Manila", "Metro Manila"],
    ["Pateros", "Metro Manila"],
    ["Cebu City", "Cebu"],
    ["Mandaue City", "Cebu"],
    ["Davao City", "Davao del Sur"],
    ["Baguio City", "Benguet"],
    ["Iloilo City", "Iloilo"],
    ["Bacolod City", "Negros Occidental"],
    ["Cagayan de Oro City", "Misamis Oriental"],
    ["Zamboanga City", "Zamboanga del Sur"],
    ["General Santos City", "South Cotabato"],
    ["Isabela City", "Basilan"],
    ["Cotabato City", "Maguindanao del Norte"],
  ])("lists %s under %s", async (name, home) => {
    const found = (await loadProvinces())
      .filter(({ cities }) => cities.some((city) => city.name === name))
      .map((province) => province.name);
    expect(found).toEqual([home]);
  });
});

describe("findLocation", () => {
  it("returns the names and codes", async () => {
    expect(await findLocation(QUEZON_CITY, COMMONWEALTH)).toEqual({
      province: "Metro Manila",
      province_code: "1300000000",
      city: "Quezon City",
      city_code: QUEZON_CITY,
      barangay: "Commonwealth",
      barangay_code: COMMONWEALTH,
    });
  });

  it.each([
    ["an unknown city", "9999999999", COMMONWEALTH],
    ["a barangay in another city", "1380300000", COMMONWEALTH],
    ["a path instead of a code", "../../package", COMMONWEALTH],
    ["nothing", "", ""],
  ])("refuses %s", async (_, city, barangay) => {
    expect(await findLocation(city, barangay)).toBeNull();
  });
});

describe("provinceOf", () => {
  it("finds the province of a city", async () => {
    const provinces = await loadProvinces();
    expect(provinceOf(provinces, QUEZON_CITY)?.name).toBe("Metro Manila");
    expect(provinceOf(provinces, "")).toBeUndefined();
  });
});
