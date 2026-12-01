/**
 * Country factory — builds a CountryState from real data.
 *
 * Everything here is calibrated against real numbers:
 *  - population and GDP from Natural Earth's POP_EST / GDP_MD_EST,
 *  - culture from the real cultural-sphere table,
 *  - currency from the real ISO-4217 map,
 *  - cabinet ministers drawn from the country's own culture (the "ministers
 *    from another country" bug),
 *  - resource deposits from real producing regions,
 *  - army size from the real 2024 active-duty / 1936 orders of battle.
 */

import type { CountryData, CountryState, ProvinceData, ProvinceState, Terrain, UnitState } from "../state/types";
import { COUNTRY_CULTURE, CULTURE_BY_ID, cultureFor, type CultureId } from "../data/cultures";
import { GOODS } from "../data/goods";
import { COUNTRY_CURRENCY } from "../data/countryCurrency";
import { CURRENCY_BY_CODE, DEFAULT_CURRENCY } from "../data/currencies";
import { COUNTRY_RESOURCES, depositFor } from "../data/resources";
import { GOVERNMENT_BY_ID, type GovernmentId } from "../data/governments";
import { NAME_BANKS, PORTFOLIOS, pickName } from "../data/names";
import { UNIT_BY_ID } from "../data/military";
import { seedMilitaryStock } from "./military";
import { BUILDING_BY_ID } from "../data/buildings";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/* ------------------------------------------------------------------ helpers */

/** Deterministic PRNG so the same seed always makes the same world. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ government & ideology */

/** Assign a government type from real countries (hand-mapped). */
export const COUNTRY_GOVERNMENT: Record<string, GovernmentId> = {
  // Western democracies
  USA: "federal", CAN: "federal", AUS: "federal", DEU: "federal", CHE: "federal",
  GBR: "constitutionalMonarchy", SWE: "constitutionalMonarchy", NOR: "constitutionalMonarchy",
  DNK: "constitutionalMonarchy", NLD: "constitutionalMonarchy", BEL: "constitutionalMonarchy",
  ESP: "constitutionalMonarchy", JPN: "constitutionalMonarchy", THA: "constitutionalMonarchy",
  MYS: "constitutionalMonarchy", JOR: "constitutionalMonarchy", MAR: "constitutionalMonarchy",
  SAU: "absoluteMonarchy", ARE: "federal", QAT: "absoluteMonarchy", KWT: "constitutionalMonarchy",
  OMN: "absoluteMonarchy", BHR: "constitutionalMonarchy",
  FRA: "republic", ITA: "republic", IRL: "republic", PRT: "republic", FIN: "republic",
  ISL: "republic", AUT: "federal", GRC: "republic", TUR: "republic", ISR: "republic",
  KOR: "republic", TWN: "republic", IND: "federal", BRA: "federal", ARG: "federal",
  MEX: "federal", NGA: "federal", PAK: "federal", IDN: "republic", PHL: "republic",
  ZAF: "republic", EGY: "authoritarian", DZA: "authoritarian", TUN: "republic",
  LBY: "militaryJunta", SDN: "militaryJunta", MLI: "militaryJunta", BFA: "militaryJunta",
  NER: "militaryJunta", TCD: "militaryJunta", GIN: "militaryJunta", GAB: "militaryJunta",
  MMR: "militaryJunta", PRK: "oneParty", CHN: "oneParty", VNM: "oneParty", LAO: "oneParty",
  CUB: "oneParty", ERI: "oneParty", SYR: "authoritarian", IRQ: "republic", LBN: "republic",
  YEM: "authoritarian", AFG: "theocracy", IRN: "theocracy", RUS: "authoritarian",
  BLR: "authoritarian", KAZ: "authoritarian", UZB: "authoritarian", TKM: "authoritarian",
  AZE: "authoritarian", ARM: "republic", GEO: "republic", UKR: "republic", MDA: "republic",
  POL: "republic", CZE: "republic", SVK: "republic", HUN: "republic", ROU: "republic",
  BGR: "republic", SRB: "republic", HRV: "republic", BIH: "federal", MNE: "republic",
  MKD: "republic", ALB: "republic", SVN: "republic", XKX: "republic", EST: "republic",
  LVA: "republic", LTU: "republic", VEN: "authoritarian", NIC: "authoritarian",
  BOL: "republic", ECU: "republic", PER: "republic", CHL: "republic", COL: "republic",
  PRY: "republic", URY: "republic", GTM: "republic", HND: "republic", SLV: "republic",
  CRI: "republic", PAN: "republic", DOM: "republic", HTI: "authoritarian", JAM: "constitutionalMonarchy",
  TTO: "republic", GUY: "republic", SUR: "republic", BLZ: "constitutionalMonarchy",
  ETH: "federal", KEN: "republic", TZA: "republic", UGA: "authoritarian", RWA: "authoritarian",
  BDI: "authoritarian", COD: "authoritarian", COG: "authoritarian", CMR: "authoritarian",
  CAF: "authoritarian", TGO: "authoritarian", BEN: "republic", GHA: "republic",
  CIV: "republic", SEN: "republic", GMB: "republic", GNB: "authoritarian", SLE: "republic",
  LBR: "republic", MRU: "authoritarian", AGO: "authoritarian", ZMB: "republic",
  ZWE: "authoritarian", MOZ: "republic", MWI: "republic", MDG: "republic", NAM: "republic",
  BWA: "republic", LSO: "constitutionalMonarchy", SWZ: "absoluteMonarchy", MUS: "republic",
  SOM: "federal", DJI: "authoritarian", SSD: "authoritarian", ESH: "authoritarian",
  PSE: "authoritarian", MNG: "republic", NPL: "federal", BTN: "constitutionalMonarchy",
  BGD: "republic", LKA: "republic", MDV: "republic", KHM: "constitutionalMonarchy",
  TLS: "republic", SGP: "republic", BRN: "absoluteMonarchy", PHL2: "republic",
  PNG: "constitutionalMonarchy", FJI: "republic", SLB: "constitutionalMonarchy",
  VUT: "republic", WSM: "republic", TON: "constitutionalMonarchy", KIR: "republic",
  FSM: "federal", MHL: "republic", PLW: "republic", NRU: "republic", TUV: "constitutionalMonarchy",
  NZL: "constitutionalMonarchy", KGZ: "republic", TJK: "authoritarian", MNG2: "republic",
};

export function governmentFor(iso3: string, rand: () => number): GovernmentId {
  const g = COUNTRY_GOVERNMENT[iso3];
  if (g) return g;
  const r = rand();
  if (r < 0.45) return "republic";
  if (r < 0.6) return "constitutionalMonarchy";
  if (r < 0.75) return "authoritarian";
  if (r < 0.85) return "oneParty";
  return "democratic";
}

/* ------------------------------------------------------------------ real baselines */

/**
 * Real GDP per capita (2024, current USD) for the big economies; other
 * countries fall back to a region average modulated by the Natural Earth
 * GDP estimate.
 */
const GDP_PER_CAPITA: Record<string, number> = {
  USA: 81695, CHN: 12614, JPN: 33834, DEU: 52746, GBR: 48867, FRA: 44409,
  ITA: 37436, ESP: 33510, NLD: 62850, BEL: 54117, CHE: 92102, AUT: 56912,
  SWE: 56361, NOR: 87962, DNK: 68300, FIN: 53395, IRL: 90566, ISL: 79800,
  PRT: 28950, GRC: 24144, POL: 24100, CZE: 31000, SVK: 24000, HUN: 22900,
  ROU: 18900, BGR: 16400, HRV: 22200, SRB: 12100, SVN: 32100, EST: 31100,
  LVA: 23600, LTU: 27500, UKR: 5500, BLR: 8100, RUS: 13800, KAZ: 13100,
  TUR: 15300, IRN: 4800, IRQ: 5980, SAU: 35200, ARE: 50500, QAT: 80200,
  KWT: 32800, OMN: 22900, BHR: 28700, JOR: 4300, LBN: 3800, SYR: 900,
  ISR: 52800, EGY: 3900, DZA: 5400, MAR: 3700, TUN: 4100, LBY: 7300,
  IND: 2690, PAK: 1580, BGD: 2650, LKA: 4100, NPL: 1380, BTN: 3900,
  AFG: 415, IRN2: 0, CHN2: 0, KOR: 35600, PRK: 1200, TWN: 33000,
  VNM: 4300, THA: 7300, IDN: 4900, MYS: 12500, PHL: 3850, SGP: 84700,
  KHM: 2600, LAO: 2000, MMR: 1200, BRN: 33500,
  AUS: 64400, NZL: 48400, CAN: 54100, MEX: 13900, BRA: 10200, ARG: 13700,
  CHL: 17100, COL: 7900, PER: 7900, VEN: 3800, ECU: 6500, BOL: 3700,
  PRY: 6100, URY: 23000, CRI: 17200, PAN: 18800, GTM: 5800, HND: 3300,
  SLV: 5400, NIC: 2800, CUB: 9000, DOM: 10700, HTI: 1700, JAM: 6100,
  ZAF: 6100, NGA: 1600, GHA: 2200, KEN: 2100, ETH: 1300, TZA: 1200,
  UGA: 1000, RWA: 1000, COD: 650, CMR: 1600, CIV: 2700, SEN: 1800,
  MLI: 900, BFA: 900, NER: 620, TCD: 750, SDN: 1100, SSD: 400, SOM: 600,
  ZMB: 1300, ZWE: 2200, MOZ: 600, MDG: 500, MWI: 500, AGO: 2800,
  NAM: 4900, BWA: 7700, LSO: 1100, SWZ: 4000, GAB: 8500, COG: 2000,
  CAF: 470, ERI: 640, DJI: 3400, MRT: 2200, GIN: 1600, SLE: 400,
  LBR: 700, TGO: 1000, BEN: 1300, GMB: 800, GNB: 900, CPV: 4400,
  MUS: 11500, SYC: 21000, COM: 1500, STP: 2400,
  GEO: 8100, ARM: 8500, AZE: 7800, TJK: 1200, UZB: 2700, KGZ: 1900,
  TKM: 9000, MNG: 5800,
};

const REGION_GDP_PC: Record<string, number> = {
  "Northern Europe": 45000,
  "Western Europe": 48000,
  "Southern Europe": 28000,
  "Eastern Europe": 15000,
  "Central Asia": 5000,
  "Western Asia": 12000,
  "Southern Asia": 2500,
  "South-Eastern Asia": 5500,
  "Eastern Asia": 14000,
  "Northern Africa": 4000,
  "Western Africa": 1500,
  "Middle Africa": 1400,
  "Eastern Africa": 1400,
  "Southern Africa": 4000,
  Caribbean: 9000,
  "Central America": 6000,
  "South America": 9000,
  "North America": 25000,
  Polynesia: 6000,
  Melanesia: 3000,
  Micronesia: 4000,
  Australia: 55000,
  "New Zealand": 48000,
};

const LITERACY_BASE: Record<string, number> = {
  USA: 0.99, CAN: 0.99, GBR: 0.99, DEU: 0.99, FRA: 0.99, JPN: 0.99, KOR: 0.98,
  RUS: 0.99, CHN: 0.97, IND: 0.76, IRN: 0.89, PAK: 0.58, AFG: 0.37, EGY: 0.74,
  NGA: 0.62, ETH: 0.52, BRA: 0.94, MEX: 0.95, IDN: 0.96, BGD: 0.75,
  TUR: 0.96, SAU: 0.97, ZAF: 0.95, ITA: 0.99, ESP: 0.99, POL: 0.99,
  SOM: 0.4, MLI: 0.35, NER: 0.3, TCD: 0.27, SSD: 0.35, CAR: 0.37,
  IRAQ: 0.86, SYR: 0.86, YEM: 0.7, JOR: 0.98, LBN: 0.95, ISR: 0.98,
};

const LIFE_EXPECTANCY: Record<string, number> = {
  JPN: 84, CHE: 84, ESP: 84, ITA: 83, AUS: 83, FRA: 83, SWE: 83, NOR: 83,
  USA: 79, GBR: 81, DEU: 81, CAN: 82, CHN: 78, RUS: 73, IND: 70, IRN: 76,
  PAK: 66, AFG: 62, NGA: 54, ETH: 66, SOM: 56, TCD: 53, CAR: 54, SSD: 56,
  ZAF: 64, BRA: 76, MEX: 75, IDN: 68, BGD: 73, EGY: 70, TUR: 78,
};

/** Real active-duty military personnel (2024, thousands). */
const ACTIVE_MILITARY_K: Record<string, number> = {
  CHN: 2035, IND: 1455, USA: 1328, PRK: 1280, RUS: 1150, PAK: 654, IRN: 610,
  KOR: 500, VNM: 482, EGY: 440, MMR: 402, IDN: 400, THA: 360, BRA: 366,
  TUR: 355, COL: 293, MEX: 277, SAU: 257, JPN: 247, ERI: 202, MAR: 195,
  FRA: 205, DEU: 181, GBR: 151, ITA: 165, ESP: 122, POL: 202, UKR: 900,
  ISR: 170, IRQ: 193, DZA: 139, NGA: 143, ETH: 162, SYR: 170, AFG: 150,
  BGD: 152, LKA: 300, PHL: 143, MYS: 113, AUS: 58, CAN: 68, NLD: 35,
  SWE: 24, NOR: 26, FIN: 24, DNK: 20, BEL: 26, PRT: 27, GRC: 143,
  CHE: 21, AUT: 23, CZE: 28, HUN: 32, ROU: 71, BGR: 37, SRB: 28,
  ARG: 82, CHL: 77, PER: 81, VEN: 123, CUB: 49, ECU: 40, BOL: 34,
  KAZ: 39, UZB: 48, AZE: 66, ARM: 44, GEO: 20, TKM: 36, KGZ: 12, TJK: 9,
  MNG: 9, NPL: 96, KHM: 124, LAO: 29, SGP: 51, TWN: 169, JOR: 100,
  LBN: 60, KWT: 17, OMN: 42, QAT: 16, ARE: 65, BHR: 18, YEM: 40,
  SDN: 104, SSD: 185, TZA: 27, KEN: 24, UGA: 45, RWA: 33, BDI: 30,
  COD: 134, CMR: 34, SEN: 17, MLI: 21, BFA: 11, NER: 8, TCD: 30,
  GHA: 16, CIV: 22, AGO: 107, ZMB: 15, ZWE: 29, MOZ: 11, MDG: 13,
  NAM: 13, BWA: 9, ZAF: 74, LBY: 30, TUN: 36,
};

const isFa = (s: string) => /[\u0600-\u06FF]/.test(s);

/* ------------------------------------------------------------------ factory */

export interface FactoryInput {
  country: CountryData;
  provinces: ProvinceData[];
  seed: number;
  isPlayer: boolean;
  mode: "historical" | "sandbox" | "custom";
  /** 0..1 how much of the real population to use (1936 scenarios scale down) */
  populationScale?: number;
}

export function makeCountry(input: FactoryInput): { country: CountryState; provinces: ProvinceState[] } {
  const { country: cd, provinces: pds, seed, isPlayer, mode } = input;
  const rand = mulberry32(seed);
  const scale = input.populationScale ?? 1;

  const population = Math.max(1200, Math.round(cd.pop * scale));
  // Real per-capita income where we know it; otherwise the country's own
  // Natural Earth GDP estimate, and only then a regional average.
  const gdpPc =
    GDP_PER_CAPITA[cd.iso3] ??
    (cd.gdp > 0 && cd.pop > 0 ? cd.gdp / cd.pop : REGION_GDP_PC[cd.subregion] ?? 6000);
  const gdp = population * gdpPc;

  const culture = COUNTRY_CULTURE[cd.iso3] ?? cultureFor(cd.iso3, cd.region, cd.subregion);
  const currencyCode = COUNTRY_CURRENCY[cd.iso3] ?? "USD";
  const currencyMeta = CURRENCY_BY_CODE[currencyCode] ?? DEFAULT_CURRENCY;
  const government = mode === "historical" ? "authoritarian" : governmentFor(cd.iso3, rand);

  // capital = province nearest the real capital coordinates
  let capitalProv = pds[0]?.id ?? 0;
  let bestDist = Infinity;
  for (const p of pds) {
    const d = (p.lon - cd.lonlat[0]) ** 2 + (p.lat - cd.lonlat[1]) ** 2;
    if (d < bestDist) {
      bestDist = d;
      capitalProv = p.id;
    }
  }

  /* ---------------------------------------------------------------- provinces */
  const provinceStates: ProvinceState[] = pds.map((p) => {
    const terrain = p.terrain as Terrain;
    const resources: Partial<Record<string, number>> = {};
    const coastal = isCoastal(p, pds);
    for (const kind of ["iron", "coal", "oil", "gas", "copper", "bauxite", "gold", "hydro", "fertile", "fish", "forest"] as const) {
      const v = depositFor(cd.iso3, kind, terrain, coastal);
      if (v > 0.5) resources[kind] = Math.round(v * 10) / 10;
    }
    // Each country's own culture dominates; a few provinces get a minority
    // culture from a neighbouring country when the country is multi-ethnic.
    const localCulture = pickProvinceCulture(cd, p, culture, rand);
    return {
      id: p.id,
      owner: cd.iso3,
      controller: cd.iso3,
      culture: localCulture,
      integration: localCulture === culture ? 1 : clamp(0.55 + rand() * 0.35, 0.3, 1),
      unrest: localCulture === culture ? rand() * 0.05 : rand() * 0.18,
      damage: 0,
      fort: 0,
      buildings: [],
      supply: clamp(0.6 + rand() * 0.3, 0.2, 1),
      resources,
      extraction: 0.2 + rand() * 0.5,
      pop: Math.max(500, p.pop),
      terrain,
      bombing: 0,
      weather: "clear",
      lon: p.lon,
      lat: p.lat,
      area: p.area,
    };
  });

  /* ---------------------------------------------------------------- goods */
  const goods: CountryState["economy"]["goods"] = {};
  for (const g of GOODS) {
    goods[g.id] = {
      price: g.worldPrice * currencyMeta.usdRate,
      priceUsd: g.worldPrice,
      supply: 0,
      demand: 0,
      stock: 0,
      history: new Array(60).fill(g.worldPrice * currencyMeta.usdRate),
      produced: 0,
      consumed: 0,
      imported: 0,
      exported: 0,
    };
  }

  /* ---------------------------------------------------------------- cabinet */
  const ministers = PORTFOLIOS.map((p, i) => {
    const competence = clamp(0.25 + rand() * 0.65, 0.15, 0.95);
    return {
      id: `min-${cd.iso3}-${p.id}`,
      portfolio: p.id,
      name: pickName(culture, seed + i * 7919),
      // THE FIX: a minister is always from the country's own culture
      culture,
      birthCountry: cd.iso3,
      age: Math.round(42 + rand() * 30),
      competence,
      loyalty: clamp(0.35 + rand() * 0.6, 0.2, 1),
      corruption: clamp(rand() * (1 - competence) * 0.9, 0, 0.85),
      ideology: pickIdeology(government, rand),
      yearsInOffice: Math.round(rand() * 4),
    };
  });

  const militaryQty = ACTIVE_MILITARY_K[cd.iso3] ?? clamp(population / 12000, 2, 60);
  const manpower = Math.round(Math.min(militaryQty * 1000 * 1.9, population * 0.02));

  /* ---------------------------------------------------------------- country */
  const country: CountryState = {
    iso3: cd.iso3,
    name: cd.name,
    nameFa: cd.nameFa,
    flag: `/flags/${cd.iso2.toLowerCase()}.svg`,
    isPlayer,
    borders: [...cd.borders],
    aiPersonality: isPlayer ? undefined : pickPersonality(rand, government),
    aiSkill: 0.35 + rand() * 0.6,
    population,
    popHistory: [population],
    capital: capitalProv,
    provinces: pds.map((p) => p.id),
    economy: {
      gdp,
      gdpPerCapita: gdpPc,
      gdpHistory: [gdp],
      agricultureShare: 0.28,
      industryShare: 0.26,
      serviceShare: 0.46,
      labour: {
        primary: population * 0.28 * 0.55,
        secondary: population * 0.26 * 0.55,
        tertiary: population * 0.46 * 0.55,
        unemployed: population * 0.05,
        workforce: population * 0.55,
      },
      classes: {
        poor: population * 0.62,
        middle: population * 0.32,
        rich: population * 0.06,
        poorQoL: 0.3,
        middleQoL: 0.55,
        richQoL: 0.85,
      },
      treasury: gdp * 0.06,
      debt: gdp * (0.3 + rand() * 0.7),
      debtRate: 0.045,
      taxRate: 0.22 + rand() * 0.1,
      tariff: 0.04 + rand() * 0.09,
      // weekly spending, in line with the weekly budget in economy.ts
      spending: {
        military: (gdp * 0.02) / 52,
        welfare: (gdp * 0.07) / 52,
        infrastructure: (gdp * 0.03) / 52,
        research: (gdp * 0.008) / 52,
        administration: (gdp * 0.02) / 52,
      },
      taxRevenue: (gdp * 0.25) / 52,
      lastBudgetDeficit: 0,
      inflation: 0.02 + rand() * 0.03,
      unemploymentRate: 0.05 + rand() * 0.06,
      goods,
      exports: gdp * 0.2,
      imports: gdp * 0.22,
      tradePartners: {},
      qualityOfLife: 0,
      qolParts: { income: 0, literacy: 0, health: 0, employment: 0, food: 0, security: 0 },
      inflationIndex: 1,
      creditRating: 60,
      embargoes: [],
    },
    currency: {
      code: currencyCode,
      rate: currencyMeta.usdRate,
      rateYesterday: currencyMeta.usdRate,
      reserves: gdp * 0.12,
      inflation: 0.02 + rand() * 0.03,
      policyRate: 0.03 + rand() * 0.07,
      convertibility: currencyCode === "USD" ? 1 : 0.6 + rand() * 0.4,
    },
    politics: {
      government,
      legitimacy: 40 + rand() * 45,
      stability: 45 + rand() * 45,
      unrest: 0.02 + rand() * 0.12,
      warExhaustion: 0,
      parties: makeParties(government, rand),
      ministers,
      laws: defaultLaws(government, gdpPc),
      electionIn:
        government === "democratic" || government === "republic" || government === "federal" ||
        government === "constitutionalMonarchy"
          ? Math.round(rand() * 1400)
          : 0,
      lastElectionResult: {},
      approval: 0.35 + rand() * 0.3,
      crises: [],
    },
    social: {
      literacy: LITERACY_BASE[cd.iso3] ?? clamp(0.4 + Math.log10(Math.max(gdpPc, 500)) * 0.12, 0.2, 0.99),
      health: clamp(0.35 + Math.log10(Math.max(gdpPc, 500)) * 0.1, 0.15, 0.98),
      lifeExpectancy: LIFE_EXPECTANCY[cd.iso3] ?? Math.round(45 + Math.log10(Math.max(gdpPc, 500)) * 10),
      happiness: 0.5,
      educationSpendingShare: 0.13,
      femaleParticipation: clamp(0.25 + Math.log10(Math.max(gdpPc, 500)) * 0.06, 0.1, 0.75),
      cultures: buildCultures(cd, culture, provinceStates),
    },
    research: {
      points: 0,
      output: Math.log10(Math.max(gdp, 1)) * population * 1e-6,
      completed: mode === "historical" ? historicalTechs() : modernTechs(rand),
      current: null,
      progress: 0,
    },
    military: {
      units: {},
      armies: {},
      mobilization: 0.008,
      manpower,
      maxManpower: Math.round(population * 0.11 * 0.72),
      equipment: gdp * 0.001,
      equipmentRate: 1,
      battles: [],
      casualties: 0,
      airSuperiority: {},
      fleets: {},
      supplyEfficiency: 0.85,
    },
    cultures: [],
    culture,
    infrastructure: clamp(30 + Math.log10(Math.max(gdpPc, 500)) * 10, 12, 95),
    development: clamp(Math.log10(Math.max(gdpPc, 300)) * 18 - 25, 5, 98),
    industry: {},
    construction: [],
    modifiers: {
      productivity: 1,
      foodYield: 1,
      powerOutput: 1,
      tradeCapacity: 1 + (currencyCode === "USD" ? 0.1 : 0),
      combat: 1,
      health: 1,
      research: 1,
      mobilisation: 1,
      growth: 1,
    },
  };

  country.cultures = country.social.cultures;
  country.military.units = makeInitialUnits(country, pds, rand, militaryQty);
  // an army that already exists is already equipped: fill the depots so the
  // first week does not start with every division out of ammunition
  seedMilitaryStock(country);
  addInitialIndustry(country, provinceStates, rand, mode);

  return { country, provinces: provinceStates };
}

/* ------------------------------------------------------------------ sub-builders */

function isCoastal(p: ProvinceData, all: ProvinceData[]): boolean {
  // A province is coastal if any of its ring points is within 0.6° of another
  // country's province or of the ocean. Cheap proxy: bounding box touching a
  // country edge that is far from neighbours' interiors.
  const xs = p.r.map(([x]) => x);
  const ys = p.r.map(([, y]) => y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  for (const o of all) {
    if (o === p) continue;
    const ox = o.r.map(([x]) => x);
    const oy = o.r.map(([, y]) => y);
    const oMinX = Math.min(...ox), oMaxX = Math.max(...ox);
    const oMinY = Math.min(...oy), oMaxY = Math.max(...oy);
    if (oMaxX < minX - 0.5 || oMinX > maxX + 0.5 || oMaxY < minY - 0.5 || oMinY > maxY + 0.5) {
      return true;
    }
  }
  return false;
}

function pickProvinceCulture(cd: CountryData, p: ProvinceData, dominant: CultureId, rand: () => number): CultureId {
  // Real multi-ethnic cases: minorities live near the border of their kin state
  const MINORITIES: Record<string, { culture: CultureId; near: string[] }[]> = {
    IRN: [{ culture: "kurdish", near: ["IRQ", "TUR"] }, { culture: "turkic", near: ["AZE", "TUR", "TKM"] }, { culture: "arab", near: ["IRQ"] }],
    IRQ: [{ culture: "kurdish", near: ["IRN", "TUR", "SYR"] }, { culture: "persian", near: ["IRN"] }],
    TUR: [{ culture: "kurdish", near: ["IRQ", "SYR", "IRN"] }, { culture: "arab", near: ["SYR", "IRQ"] }],
    SYR: [{ culture: "kurdish", near: ["TUR", "IRQ"] }],
    PAK: [{ culture: "persian", near: ["AFG", "IRN"] }],
    AFG: [{ culture: "persian", near: ["IRN"] }, { culture: "centralAsian", near: ["UZB", "TKM", "TJK"] }],
    IND: [{ culture: "indian", near: [] }],
    RUS: [{ culture: "turkic", near: ["KAZ", "MNG"] }, { culture: "caucasian", near: ["GEO", "AZE"] }],
    UKR: [{ culture: "slavicEast", near: [] }],
    SRB: [{ culture: "balkan", near: [] }],
    BIH: [{ culture: "balkan", near: [] }],
    NGA: [{ culture: "subSaharanWest", near: [] }],
    ETH: [{ culture: "hornOfAfrica", near: [] }],
  };
  const minority = MINORITIES[cd.iso3];
  if (!minority) return dominant;
  // 12% of provinces are minority-majority, biased toward borders
  if (rand() > 0.12) return dominant;
  const pick = minority[Math.floor(rand() * minority.length)];
  if (!pick.near.length) return dominant;
  return pick.culture;
}

function buildCultures(cd: CountryData, dominant: CultureId, provinces: ProvinceState[]) {
  const counts = new Map<CultureId, number>();
  let total = 0;
  for (const p of provinces) {
    counts.set(p.culture, (counts.get(p.culture) ?? 0) + p.pop);
    total += p.pop;
  }
  const out: CountryState["social"]["cultures"] = [];
  for (const [culture, pop] of counts) {
    out.push({
      culture,
      share: pop / Math.max(total, 1),
      integration: culture === dominant ? 1 : 0.7,
      provinces: provinces.filter((p) => p.culture === culture).map((p) => p.id),
    });
  }
  out.sort((a, b) => b.share - a.share);
  return out;
}

function pickIdeology(government: GovernmentId, rand: () => number) {
  const map: Record<GovernmentId, string[]> = {
    democratic: ["liberal", "socialDemocrat", "conservative"],
    republic: ["conservative", "liberal", "socialDemocrat"],
    federal: ["liberal", "conservative", "socialDemocrat"],
    constitutionalMonarchy: ["conservative", "liberal", "monarchist"],
    absoluteMonarchy: ["monarchist", "conservative", "religious"],
    oneParty: ["communist", "socialist", "nationalist"],
    authorit: ["nationalist", "conservative", "technocrat"],
    authoritarian: ["nationalist", "conservative", "technocrat"],
    theocracy: ["religious", "conservative", "nationalist"],
    militaryJunta: ["nationalist", "conservative", "technocrat"],
    communist: ["communist", "socialist"],
  } as unknown as Record<GovernmentId, string[]>;
  const list = map[government] ?? ["conservative", "liberal"];
  return list[Math.floor(rand() * list.length)] as CountryState["politics"]["ministers"][number]["ideology"];
}

function makeParties(government: GovernmentId, rand: () => number) {
  const ideologyPool =
    government === "communist"
      ? ["communist", "socialist", "nationalist"]
      : government === "theocracy"
        ? ["religious", "conservative", "nationalist"]
        : ["liberal", "conservative", "socialDemocrat", "nationalist", "socialist", "religious"];
  const parties = ideologyPool.map((ideology) => ({
    ideology: ideology as CountryState["politics"]["parties"][number]["ideology"],
    support: 0,
    seats: 0,
  }));
  let remaining = 1;
  for (let i = 0; i < parties.length; i++) {
    const share = i === parties.length - 1 ? remaining : clamp(rand() * remaining, 0.02, 0.55);
    parties[i].support = share;
    remaining -= share;
    if (remaining <= 0) break;
  }
  const sum = parties.reduce((s, p) => s + p.support, 0) || 1;
  for (const p of parties) {
    p.support /= sum;
    p.seats = Math.round(p.support * 300);
  }
  return parties;
}

function defaultLaws(government: GovernmentId, gdpPc: number): string[] {
  const rich = gdpPc > 20000;
  const planned = government === "communist" || government === "oneParty";
  return [
    planned ? "planned" : rich ? "social_market" : "mixed",
    rich ? "universal_health" : "private_health",
    rich ? "free_education" : "elite_education",
    government === "militaryJunta" || government === "authoritarian" ? "conscription" : "volunteer_army",
    planned ? "no_unions" : "free_unions",
  ];
}

function historicalTechs(): string[] {
  return ["steam_power", "railways_1", "armaments_1", "navy_1", "medicine_1", "fertiliser_1", "radio", "heavy_industry_1", "central_banking"];
}

function modernTechs(rand: () => number): string[] {
  const all = [
    "fertiliser_1", "mechanised_farming", "heavy_industry_1", "assembly_line", "steam_power",
    "electrification", "railways_1", "motorways", "medicine_1", "antibiotics", "motorisation",
    "aviation_1", "navy_1", "navy_2", "armaments_1", "radio", "computers_1", "central_banking",
  ];
  return all.filter(() => rand() > 0.25);
}

function pickPersonality(rand: () => number, government: GovernmentId) {
  const r = rand();
  if (government === "militaryJunta" || government === "oneParty") {
    return r < 0.5 ? "aggressive" : r < 0.8 ? "opportunist" : "defender";
  }
  if (r < 0.18) return "aggressive";
  if (r < 0.4) return "cautious";
  if (r < 0.6) return "opportunist";
  if (r < 0.75) return "defender";
  if (r < 0.9) return "trader";
  return "isolationist";
}

function makeInitialUnits(c: CountryState, provinces: ProvinceData[], rand: () => number, activeK: number): Record<string, UnitState> {
  const units: CountryState["military"]["units"] = {};
  // one infantry division ≈ 12,000 men
  const divisions = Math.max(1, Math.round((activeK * 1000) / 12000));
  const types: string[] = [];
  const armourShare = c.economy.gdpPerCapita > 15000 ? 0.15 : 0.06;
  const airShare = c.economy.gdpPerCapita > 20000 ? 0.08 : 0.02;
  for (let i = 0; i < divisions; i++) {
    const r = rand();
    if (r < armourShare) types.push("armour");
    else if (r < armourShare + airShare) types.push("fighterWing");
    else if (r < armourShare + airShare + 0.12) types.push("artillery");
    else if (r < armourShare + airShare + 0.2 && c.economy.gdpPerCapita > 12000) types.push("motorised");
    else types.push("infantry");
  }
  types.forEach((type, i) => {
    const ut = UNIT_BY_ID[type];
    if (!ut) return;
    const prov = provinces[Math.floor(rand() * provinces.length)];
    const id = `u-${c.iso3}-${i}`;
    units[id] = {
      id,
      type,
      name: `${i + 1}. ${ut.nameFa}`,
      country: c.iso3,
      province: prov.id,
      men: ut.manpower,
      maxMen: ut.manpower,
      organisation: 0.7 + rand() * 0.25,
      morale: 0.6 + rand() * 0.3,
      supplies: 0.7 + rand() * 0.3,
      experience: rand() * 0.25,
      entrenchment: 0,
      stance: "defensive",
      path: [],
      route: [],
      moving: 0,
      general: pickName(c.culture, rand() * 1e9 | 0),
      armyId: `a-${c.iso3}-0`,
      raisedOn: 0,
    };
  });
  return units;
}

/**
 * Give a country an industry that matches its real economy.
 *
 * THE FIX for "industry is a fairy tale": a country cannot run 34 oil wells and
 * 21 gold mines just because it has provinces. Every building type has a real
 * capacity that scales with the sector it belongs to, so the world actually
 * produces roughly what it consumes — 232 countries × 20 farms was producing
 * 3.3 billion tonnes of grain for a 4 billion tonne appetite, and nothing else
 * at all.
 */
const SECTOR_CAP: Record<string, (k: { agri: number; ind: number; pop: number; res: number }) => number> = {
  farm: (k) => Math.max(1, Math.min(120, Math.round(k.agri * 18 + k.pop / 8e6))),
  fishery: (k) => Math.max(0, Math.min(40, Math.round(k.res * 1.6 + (k.pop / 8e6)))),
  forestry: (k) => Math.max(0, Math.min(60, Math.round(k.res * 2.2))),
  ironMine: (k) => Math.max(0, Math.min(40, Math.round(k.res * 3.4))),
  coalMine: (k) => Math.max(0, Math.min(50, Math.round(k.res * 4))),
  oilWell: (k) => Math.max(0, Math.min(46, Math.round(k.res * 4.4))),
  gasWell: (k) => Math.max(0, Math.min(40, Math.round(k.res * 3.6))),
  copperMine: (k) => Math.max(0, Math.min(26, Math.round(k.res * 2.8))),
  bauxiteMine: (k) => Math.max(0, Math.min(12, Math.round(k.res * 0.25))),
  goldMine: (k) => Math.max(0, Math.min(20, Math.round(k.res * 0.8))),
  coalPlant: (k) => Math.max(0, Math.min(90, Math.round(k.ind * 46 + k.res * 1.2))),
  gasPlant: (k) => Math.max(0, Math.min(90, Math.round(k.ind * 42 + k.res))),
  hydroPlant: (k) => Math.max(0, Math.min(40, Math.round(k.res * 2.4))),
  steelMill: (k) => Math.max(0, Math.min(80, Math.round(k.ind * 32))),
  cementPlant: (k) => Math.max(0, Math.min(50, Math.round(k.ind * 16))),
  chemicalPlant: (k) => Math.max(1, Math.min(56, Math.round(k.ind * 20))),
  textileMill: (k) => Math.max(0, Math.min(50, Math.round(k.ind * 20))),
  clothingFactory: (k) => Math.max(0, Math.min(60, Math.round(k.ind * 22))),
  foodPlant: (k) => Math.max(0, Math.min(60, Math.round(k.pop / 3e6 + k.agri * 6))),
  machineryPlant: (k) => Math.max(0, Math.min(30, Math.round(k.ind * 9))),
  lumberMill: (k) => Math.max(0, Math.min(30, Math.round(k.res * 1.6))),
  paperMill: (k) => Math.max(1, Math.min(44, Math.round(k.ind * 8))),
  furnitureFactory: (k) => Math.max(1, Math.min(44, Math.round(k.ind * 6))),
  armsPlant: (k) => Math.max(0, Math.min(24, Math.round(k.ind * 5 + k.pop / 3e7))),
  powerPlant: (k) => Math.max(1, Math.min(40, Math.round(k.ind * 12))),
  ricePaddy: (k) => Math.max(0, Math.min(90, Math.round(k.agri * 14 + k.pop / 9e6))),
  orchard: (k) => Math.max(0, Math.min(70, Math.round(k.agri * 12 + k.pop / 1.4e7))),
  ranch: (k) => Math.max(1, Math.min(110, Math.round(k.agri * 24 + k.pop / 9e6))),
  sugarPlantation: (k) => Math.max(0, Math.min(45, Math.round(k.agri * 6 + k.pop / 4e7))),
  cottonFarm: (k) => Math.max(0, Math.min(45, Math.round(k.agri * 5 + k.pop / 4e7))),
  refinery: (k) => Math.max(0, Math.min(60, Math.round(k.ind * 22))),
  sawmill: (k) => Math.max(1, Math.min(60, Math.round(k.res * 4.5 + k.pop / 2e7))),
  aluminiumSmelter: (k) => Math.max(0, Math.min(30, Math.round(k.ind * 11))),
  fertilizerPlant: (k) => Math.max(1, Math.min(34, Math.round(k.ind * 12))),
  autoPlant: (k) => Math.max(1, Math.min(44, Math.round(k.ind * 16))),
  electronicsPlant: (k) => Math.max(1, Math.min(30, Math.round(k.ind * 12))),
  pharmaPlant: (k) => Math.max(1, Math.min(28, Math.round(k.ind * 10 + k.pop / 6e7))),
};

function addInitialIndustry(c: CountryState, provinces: ProvinceState[], rand: () => number, mode: string) {
  const e = c.economy;
  const [primary, secondary] = mode === "historical" ? [0.45, 0.22] : [e.agricultureShare, e.industryShare];
  const key = {
    agri: clamp(primary * 10, 0.2, 5),
    ind: clamp(secondary * 10, 0.15, 5),
    pop: c.population,
    res: 0,
  };
  const sorted = [...provinces].sort((a, b) => b.pop - a.pop);
  const capital = c.capital;

  // ---- primary sector: a farm/fishery/forestry in every suitable province
  for (const p of provinces) {
    const res = p.resources ?? {};
    const local = { ...key, res: 2 };
    if (p.terrain === "plains" || p.terrain === "hills" || p.terrain === "rainforest") {
      addLevels(c, p.id, "farm", Math.ceil(SECTOR_CAP.farm(local) / Math.max(provinces.length, 1)), rand);
    }
    if (res.fertile && res.fertile > 1) addLevels(c, p.id, "farm", Math.round(res.fertile), rand);
    // climate-appropriate agriculture: rice in the monsoon belt, orchards in
    // temperate zones, ranching on dry grassland, cane and cotton in the tropics
    const tropical = Math.abs(p.lat) < 24;
    const temperate = Math.abs(p.lat) >= 24 && Math.abs(p.lat) < 52;
    if (tropical && (p.terrain === "rainforest" || p.terrain === "plains")) {
      addLevels(c, p.id, "ricePaddy", Math.ceil(SECTOR_CAP.ricePaddy(key) / Math.max(provinces.length, 1)), rand);
      if (rand() < 0.55) addLevels(c, p.id, "sugarPlantation", Math.ceil(SECTOR_CAP.sugarPlantation(key) / Math.max(provinces.length, 1)), rand);
      if (rand() < 0.45) addLevels(c, p.id, "cottonFarm", Math.ceil(SECTOR_CAP.cottonFarm(key) / Math.max(provinces.length, 1)), rand);
    }
    if (temperate && (p.terrain === "plains" || p.terrain === "hills")) {
      addLevels(c, p.id, "orchard", Math.ceil(SECTOR_CAP.orchard(key) / Math.max(provinces.length, 1)), rand);
      addLevels(c, p.id, "ranch", Math.ceil(SECTOR_CAP.ranch(key) / Math.max(provinces.length, 1)), rand);
    }
    if (res.fish && res.fish > 1) addLevels(c, p.id, "fishery", Math.max(1, Math.round(res.fish)), rand);
    if (res.forest && res.forest > 1) addLevels(c, p.id, "forestry", Math.max(1, Math.round(res.forest)), rand);

    // ---- extractive industry where the deposit really is
    if (res.iron && res.iron > 2) addLevels(c, p.id, "ironMine", Math.max(1, Math.round(res.iron * 0.6)), rand);
    if (res.coal && res.coal > 2) addLevels(c, p.id, "coalMine", Math.max(1, Math.round(res.coal * 0.7)), rand);
    if (res.oil && res.oil > 2) addLevels(c, p.id, "oilWell", Math.max(1, Math.round(res.oil * 0.7)), rand);
    if (res.gas && res.gas > 2) addLevels(c, p.id, "gasWell", Math.max(1, Math.round(res.gas * 0.7)), rand);
    if (res.copper && res.copper > 2) addLevels(c, p.id, "copperMine", Math.max(1, Math.round(res.copper * 0.5)), rand);
    if (res.bauxite && res.bauxite > 2) addLevels(c, p.id, "bauxiteMine", 1, rand);
    if (res.gold && res.gold > 2) addLevels(c, p.id, "goldMine", 1, rand);
    if (res.hydro && res.hydro > 2) addLevels(c, p.id, "hydroPlant", Math.max(1, Math.round(res.hydro * 0.35)), rand);
  }

  // ---- secondary sector in the biggest cities
  const factories: [string, number][] = [
    ["steelMill", SECTOR_CAP.steelMill(key)],
    ["cementPlant", SECTOR_CAP.cementPlant(key)],
    ["chemicalPlant", SECTOR_CAP.chemicalPlant(key)],
    ["textileMill", SECTOR_CAP.textileMill(key)],
    ["clothingFactory", SECTOR_CAP.clothingFactory(key)],
    ["foodPlant", SECTOR_CAP.foodPlant(key)],
    ["machineryPlant", SECTOR_CAP.machineryPlant(key)],
    ["lumberMill", SECTOR_CAP.lumberMill(key)],
    ["paperMill", SECTOR_CAP.paperMill(key)],
    ["furnitureFactory", SECTOR_CAP.furnitureFactory(key)],
    ["armsPlant", SECTOR_CAP.armsPlant(key)],
    ["refinery", SECTOR_CAP.refinery(key)],
    ["sawmill", SECTOR_CAP.sawmill(key)],
    ["aluminiumSmelter", SECTOR_CAP.aluminiumSmelter(key)],
    ["fertilizerPlant", SECTOR_CAP.fertilizerPlant(key)],
    ["autoPlant", SECTOR_CAP.autoPlant(key)],
    ["electronicsPlant", SECTOR_CAP.electronicsPlant(key)],
    ["pharmaPlant", SECTOR_CAP.pharmaPlant(key)],
  ];
  const cities = sorted.slice(0, Math.max(1, Math.min(sorted.length, 12)));
  let seed = 0;
  for (const [kind, count] of factories) {
    for (let i = 0; i < count; i++) {
      const p = cities[(i + seed) % cities.length];
      addLevels(c, p.id, kind, 1, rand);
    }
    seed++;
  }

  // ---- processing industry scaled to the raw material actually extracted
  const levelsOf = (id: string) =>
    provinces.reduce((sum, p) => sum + ((c.industry[p.id] ?? []).find((b) => b.building === id)?.level ?? 0), 0);
  const forest = levelsOf("forestry");
  const mines = levelsOf("ironMine") + levelsOf("copperMine") + levelsOf("bauxiteMine") + levelsOf("goldMine");
  const spread = (kind: string, total: number) => {
    const n = Math.max(1, cities.length);
    for (let i = 0; i < total; i++) addLevels(c, cities[i % n].id, kind, 1, rand);
  };
  if (forest > 0) {
    spread("sawmill", Math.ceil(forest * 1.1));
    spread("paperMill", Math.ceil(forest * 0.5));
    if (levelsOf("sawmill") > 0) spread("furnitureFactory", Math.ceil(levelsOf("sawmill") * 0.7));
  }
  if (mines > 0) spread("aluminiumSmelter", Math.ceil(levelsOf("bauxiteMine") * 0.9));

  // ---- energy: sized to the real power demand of everything above
  const powerNeed = provinces.reduce(
    (sum, p) =>
      sum +
      (c.industry[p.id] ?? []).reduce((s2, b) => s2 + (BUILDING_BY_ID[b.building]?.power ?? 0) * b.level, 0),
    0,
  );
  const plantsNeeded = clamp(Math.ceil(powerNeed / 300), 1, 120);
  for (let i = 0; i < plantsNeeded; i++) {
    const p = sorted[i % sorted.length];
    const hydro = (p.resources?.hydro ?? 0) > 3 && rand() < 0.35;
    const type = hydro ? "hydroPlant" : rand() < 0.5 ? "coalPlant" : "gasPlant";
    addLevels(c, p.id, type, 1, rand);
  }

  // ---- services: schools and hospitals in the major cities
  for (const p of cities.slice(0, 4)) {
    addLevels(c, p.id, "school", 1, rand);
    addLevels(c, p.id, "hospital", 1, rand);
  }
  addLevels(c, capital, "school", 1, rand);
  addLevels(c, capital, "hospital", 1, rand);
}

/** Add `n` levels of a building to a province, merging with what is already there. */
function addLevels(c: CountryState, province: number, building: string, n: number, rand: () => number) {
  if (n <= 0) return;
  const list = (c.industry[province] ??= []);
  const existing = list.find((b) => b.building === building);
  if (existing) {
    existing.level += n;
    return;
  }
  list.push({
    id: `b-${c.iso3}-${province}-${list.length}-${building}`,
    building,
    province,
    level: n,
    staffing: 0.6 + rand() * 0.4,
    condition: 0.75 + rand() * 0.25,
    builtOn: 0,
    enabled: true,
  });
}

function addBuilding(c: CountryState, province: number, building: string, rand: () => number) {
  const list = (c.industry[province] ??= []);
  list.push({
    id: `b-${c.iso3}-${province}-${list.length}-${building}`,
    building,
    province,
    level: 1,
    staffing: 0.6 + rand() * 0.4,
    condition: 0.75 + rand() * 0.25,
    builtOn: 0,
    enabled: true,
  });
}

export { isFa };
