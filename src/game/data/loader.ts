/** Loads the real dataset from /public/data at runtime. */

import type { CountryData, ProvinceData } from "../state/types";

export interface WorldDataset {
  countries: CountryData[];
  provinces: ProvinceData[];
}

let cache: WorldDataset | null = null;

export async function loadWorldData(): Promise<WorldDataset> {
  if (cache) return cache;
  const [countries, provinces] = await Promise.all([
    fetch("/data/countries.json", { cache: "force-cache" }).then((r) => r.json() as Promise<CountryData[]>),
    fetch("/data/provinces.json", { cache: "force-cache" }).then((r) => r.json() as Promise<ProvinceData[]>),
  ]);
  cache = { countries, provinces };
  return cache;
}

export function getCached(): WorldDataset | null {
  return cache;
}
