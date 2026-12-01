/** Build a whole world from the real dataset. */

import type { CountryData, ProvinceData, WorldState, ProvinceState } from "../state/types";
import { makeCountry, mulberry32 } from "./countries";
import { initialWorldMarket } from "./market";
import { DIPLOMATIC_TIES } from "../data/ties";
import { setRelation } from "./diplomacy";

export interface WorldDataset {
  countries: CountryData[];
  provinces: ProvinceData[];
}

export function buildWorld(dataset: WorldDataset, seed = 1936, mode: "historical" | "sandbox" | "custom" = "sandbox", playerIso = "IRN"): WorldState {
  const rand = mulberry32(seed);
  const provinceByCountry = new Map<string, ProvinceData[]>();
  for (const p of dataset.provinces) {
    const arr = provinceByCountry.get(p.iso3) ?? [];
    arr.push(p);
    provinceByCountry.set(p.iso3, arr);
  }

  const world: WorldState = {
    day: 0,
    date: mode === "historical" ? "1936-01-01" : "2026-01-01",
    speed: 0,
    countries: {},
    provinces: [],
    worldMarket: initialWorldMarket(),
    events: [],
    eventHistory: [],
    log: [],
    seed,
    scenario: mode,
    player: playerIso,
    mode,
    stats: { totalPop: 0, totalGdp: 0, wars: 0, tension: 0 },
    diplomacy: {
      relations: {},
      wars: {},
      alliances: [],
      guarantees: [],
      nonAggression: [],
      tradeAgreements: [],
      militaryAccess: [],
      blocs: [],
      proposals: [],
      tension: 0,
    },
  };

  // 1936 scale: the world population was ~2.3 billion vs 8.1 billion today
  const popScale = mode === "historical" ? 0.285 : 1;

  for (const cd of dataset.countries) {
    const provs = provinceByCountry.get(cd.iso3) ?? [];
    if (!provs.length) continue;
    const { country, provinces } = makeCountry({
      country: cd,
      provinces: provs,
      seed: (seed + hashIso(cd.iso3)) >>> 0,
      isPlayer: cd.iso3 === playerIso,
      mode,
      populationScale: popScale,
    });
    world.countries[cd.iso3] = country;
    world.provinces.push(...provinces);
  }

  // sort provinces by id for fast lookups
  world.provinces.sort((a, b) => a.id - b.id);

  // real alliances and blocs
  for (const [a, b] of DIPLOMATIC_TIES.alliances) {
    if (world.countries[a] && world.countries[b]) {
      world.diplomacy.alliances.push([a, b]);
      setRelation(world.diplomacy, a, b, 85, 0);
    }
  }
  for (const [a, b] of DIPLOMATIC_TIES.hostile) {
    if (world.countries[a] && world.countries[b]) setRelation(world.diplomacy, a, b, -80, 0);
  }
  for (const [a, b] of DIPLOMATIC_TIES.friendly) {
    if (world.countries[a] && world.countries[b]) setRelation(world.diplomacy, a, b, 45, 0);
  }
  for (const [a, b] of DIPLOMATIC_TIES.trade) {
    if (world.countries[a] && world.countries[b]) world.diplomacy.tradeAgreements.push([a, b]);
  }
  world.diplomacy.blocs = DIPLOMATIC_TIES.blocs
    .map((b) => ({ ...b, members: b.members.filter((m) => world.countries[m]) }))
    .filter((b) => b.members.length > 1);

  // world stats
  let pop = 0;
  let gdp = 0;
  for (const c of Object.values(world.countries)) {
    pop += c.population;
    gdp += c.economy.gdp;
  }
  world.stats.totalPop = pop;
  world.stats.totalGdp = gdp;

  // seed relations for everyone so nobody starts at a hard zero
  const isoList = Object.keys(world.countries);
  for (let i = 0; i < isoList.length; i++) {
    for (let j = i + 1; j < isoList.length; j++) {
      const key = [isoList[i], isoList[j]].sort().join("|");
      if (!world.diplomacy.relations[key]) {
        setRelation(world.diplomacy, isoList[i], isoList[j], Math.round((rand() - 0.5) * 30), 0);
      }
    }
  }

  world.log.unshift({
    id: 1,
    day: 0,
    kind: "system",
    textFa: `جهان ساخته شد: ${Object.keys(world.countries).length} کشور و ${world.provinces.length} استان.`,
  });

  return world;
}

function hashIso(iso: string): number {
  let h = 0;
  for (let i = 0; i < iso.length; i++) h = (h * 31 + iso.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Territory ownership for the 1936 scenario: real 1936 sovereignty mapped onto
 * modern admin units. Colonies and mandates are transferred to their 1936 ruler.
 */
export const COLONIAL_1936: Record<string, string> = {
  // British Empire
  IND: "GBR", PAK: "GBR", BGD: "GBR", LKA: "GBR", MMR: "GBR", MYS: "GBR",
  SGP: "GBR", BRN: "GBR", AUS: "GBR", NZL: "GBR", CAN: "GBR", ZAF: "GBR",
  ZWE: "GBR", ZMB: "GBR", MWI: "GBR", KEN: "GBR", UGA: "GBR", TZA: "GBR",
  NGA: "GBR", GHA: "GBR", SLE: "GBR", GMB: "GBR", LSO: "GBR", BWA: "GBR",
  SWZ: "GBR", CYP: "GBR", MLT: "GBR", JAM: "GBR", TTO: "GBR", BHS: "GBR",
  BRB: "GBR", BLZ: "GBR", GUY: "GBR", FJI: "GBR", SLB: "GBR", PNG: "GBR",
  EGY: "GBR", SDN: "GBR", IRQ: "GBR", JOR: "GBR", ISR: "GBR", PSE: "GBR",
  KWT: "GBR", QAT: "GBR", BHR: "GBR", ARE: "GBR", OMN: "GBR", YEM: "GBR",
  // French Empire
  VNM: "FRA", LAO: "FRA", KHM: "FRA", DZA: "FRA", MAR: "FRA", TUN: "FRA",
  MRT: "FRA", MLI: "FRA", NER: "FRA", TCD: "FRA", SEN: "FRA", CIV: "FRA",
  BFA: "FRA", BEN: "FRA", TGO: "FRA", CMR: "FRA", CAF: "FRA", COG: "FRA",
  GAB: "FRA", MDG: "FRA", DJI: "FRA", SYR: "FRA", LBN: "FRA", GIN: "FRA",
  // Italian Empire
  LBY: "ITA", ERI: "ITA", SOM: "ITA", ALB: "ITA",
  // Soviet Union
  UKR: "RUS", BLR: "RUS", KAZ: "RUS", UZB: "RUS", TKM: "RUS", KGZ: "RUS",
  TJK: "RUS", GEO: "RUS", ARM: "RUS", AZE: "RUS",
  // Japanese Empire
  KOR: "JPN", TWN: "JPN", PRK: "JPN", MNG: "JPN",
  // German Reich
  AUT: "DEU", CZE: "DEU", POL: "DEU", LTU: "DEU", LVA: "DEU", EST: "DEU",
  // neighbours
  ROU: "ROU", HUN: "HUN", BGR: "BGR", YUG: "SRB", HRV: "SRB", BIH: "SRB",
  MNE: "SRB", MKD: "SRB", SVN: "SRB", SVK: "CZE",
};
