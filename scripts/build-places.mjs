// Builds lib/places/data from the `psgc-areas` npm package (MIT), which holds the
// Philippine Statistics Authority's list of places (PSGC, April 2024).
//
//   npm pack psgc-areas && tar xzf psgc-areas-*.tgz
//   node scripts/build-places.mjs package
//
// City and province codes are saved on Items, so after an update check that no
// code in use has disappeared.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const source = process.argv[2];
if (!source) throw new Error("Usage: node scripts/build-places.mjs <psgc-areas folder>");
const target = "lib/places/data";
const read = (name) =>
  JSON.parse(readFileSync(join(source, "data", `${name}.json`), "utf8"));

const METRO_MANILA = "1300000000"; // a region: its cities have no province

// Independent cities have no province in the PSGC, and the package puts them
// under whichever province comes before them in its spreadsheet (Cebu City under
// Siquijor). These are the provinces people look for them in.
const INDEPENDENT_CITIES = {
  "City of Baguio": "Benguet",
  "City of Angeles": "Pampanga",
  "City of Olongapo": "Zambales",
  "City of Lucena": "Quezon",
  "City of Puerto Princesa": "Palawan",
  "City of Bacolod": "Negros Occidental",
  "City of Iloilo": "Iloilo",
  "City of Cebu": "Cebu",
  "City of Lapu-Lapu": "Cebu",
  "City of Mandaue": "Cebu",
  "City of Tacloban": "Leyte",
  "City of Zamboanga": "Zamboanga del Sur",
  "City of Cagayan De Oro": "Misamis Oriental",
  "City of Iligan": "Lanao del Norte",
  "City of Davao": "Davao del Sur",
  "City of General Santos": "South Cotabato",
  "City of Butuan": "Agusan del Norte",
  "City of Isabela": "Basilan",
};

// Use the names people use: "Makati City", not "City of Makati".
function cityName(name) {
  if (name === "City of Manila") return "Manila";
  return name.replace(/^City of (.+)$/, "$1 City").replace(" De ", " de ");
}

const byName = (a, b) => a.name.localeCompare(b.name, "en", { numeric: true });

const provinces = new Map(
  read("provinces").map(({ code, name }) => [
    code,
    { code, name: name.replace("(Ligawasan)", "(BARMM)"), cities: [] },
  ]),
);
provinces.set(METRO_MANILA, { code: METRO_MANILA, name: "Metro Manila", cities: [] });
// Isabela City is also listed as a province of its own.
for (const [code, { name }] of provinces) {
  if (name.includes("Not a Province")) provinces.delete(code);
}

function provinceCode({ code, name, province, region }) {
  if (!province && region === METRO_MANILA) return METRO_MANILA;
  const home = INDEPENDENT_CITIES[name];
  if (home) return [...provinces.values()].find((p) => p.name === home).code;
  // A city's code starts with its province's code.
  if (provinces.has(province) && code.startsWith(province.slice(0, 5))) return province;
  throw new Error(`Which province is ${name} (${code}) in?`);
}

const provinceOfCity = new Map();
for (const city of [...read("cities"), ...read("municipalities")]) {
  const code = provinceCode(city);
  provinces.get(code).cities.push({ code: city.code, name: cityName(city.name) });
  provinceOfCity.set(city.code, code);
}

// { province code: { city code: [[barangay code, name], ...] } }
const barangays = {};
for (const { code, name, city, municipality } of read("barangays")) {
  const cityCode = city ?? municipality;
  const cities = (barangays[provinceOfCity.get(cityCode)] ??= {});
  const list = (cities[cityCode] ??= []);
  // A few cities have two barangays with one name. People could not tell them
  // apart in the list, so keep the first.
  if (!list.some((other) => other[1] === name)) list.push([code, name]);
}

rmSync(target, { recursive: true, force: true });
mkdirSync(join(target, "barangays"), { recursive: true });
copyFileSync(join(source, "LICENSE"), join(target, "LICENSE"));

const sorted = [...provinces.values()].sort(byName);
sorted.forEach((province) => province.cities.sort(byName));
writeFileSync(join(target, "provinces.json"), JSON.stringify(sorted) + "\n");

for (const [province, cities] of Object.entries(barangays)) {
  for (const list of Object.values(cities)) {
    list.sort((a, b) => a[1].localeCompare(b[1], "en", { numeric: true }));
  }
  writeFileSync(
    join(target, "barangays", `${province}.json`),
    JSON.stringify(cities) + "\n",
  );
}
console.log(`${sorted.length} provinces, ${provinceOfCity.size} cities and towns`);
