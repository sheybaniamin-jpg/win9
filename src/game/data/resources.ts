/**
 * Resource deposits. Real producing countries only — the province a deposit is
 * placed in is chosen deterministically from the country's province list, so a
 * coal mine can only be built where coal actually exists.
 */

export type DepositKind =
  | "iron"
  | "coal"
  | "oil"
  | "gas"
  | "copper"
  | "bauxite"
  | "gold"
  | "hydro"
  | "fertile"
  | "fish"
  | "forest";

export interface CountryResources {
  [kind: string]: number; // 0..10 abundance
}

/**
 * Abundance 0..10 derived from real world production shares (2023):
 * oil: US/SA/RU/IR/IQ/CA/AE/KW/NG/BR…
 * iron ore: AU/BR/CN/IN/RU/UA/CA/ZA…
 * coal: CN/IN/ID/US/AU/RU…
 */
export const COUNTRY_RESOURCES: Record<string, CountryResources> = {
  // -------------------------------- oil & gas
  SAU: { oil: 10, gas: 6, gold: 3, fertile: 0.2, fish: 2 },
  USA: { oil: 10, gas: 10, coal: 7, iron: 4, copper: 6, gold: 6, fertile: 8, fish: 6, hydro: 6, forest: 7 },
  RUS: { oil: 9, gas: 10, coal: 7, iron: 6, copper: 5, gold: 5, fertile: 5, fish: 6, hydro: 5, forest: 10 },
  IRN: { oil: 8, gas: 10, copper: 4, iron: 3, gold: 2, fertile: 3, fish: 2, hydro: 3 },
  IRQ: { oil: 9, gas: 5, fertile: 3 },
  ARE: { oil: 8, gas: 6, fish: 3 },
  KWT: { oil: 9, gas: 5, fish: 2 },
  QAT: { gas: 10, oil: 6 },
  OMN: { oil: 6, gas: 5, copper: 3, fish: 4 },
  CAN: { oil: 8, gas: 7, coal: 3, iron: 5, copper: 5, gold: 5, fertile: 7, fish: 7, hydro: 10, forest: 10 },
  VEN: { oil: 9, gas: 5, iron: 4, gold: 3, fertile: 4, hydro: 6, forest: 6 },
  NGA: { oil: 8, gas: 6, fertile: 5, forest: 4 },
  DZA: { oil: 6, gas: 7, iron: 3, fertile: 2, fish: 2 },
  LBY: { oil: 7, gas: 4 },
  KAZ: { oil: 7, gas: 5, coal: 5, iron: 5, copper: 5, gold: 3, fertile: 4 },
  AZE: { oil: 6, gas: 6, fertile: 3, hydro: 3 },
  TKM: { gas: 8, oil: 4, fertile: 2 },
  NOR: { oil: 7, gas: 8, fish: 8, hydro: 9, forest: 7, fertile: 3 },
  GBR: { oil: 5, gas: 5, coal: 3, fish: 5, fertile: 6, forest: 3 },
  BRA: { oil: 6, gas: 4, iron: 8, bauxite: 6, gold: 5, fertile: 9, fish: 5, hydro: 9, forest: 10 },
  MEX: { oil: 6, gas: 4, copper: 4, gold: 4, fertile: 7, fish: 5, forest: 5 },
  COL: { oil: 5, coal: 5, gold: 4, fertile: 7, hydro: 6, forest: 6 },
  ECU: { oil: 5, fertile: 5, fish: 6, hydro: 5, forest: 5 },
  ARG: { gas: 5, oil: 4, fertile: 9, fish: 4, hydro: 5, forest: 3 },
  PER: { copper: 7, gold: 5, iron: 4, fertile: 4, fish: 8, hydro: 5, forest: 5 },
  CHL: { copper: 10, gold: 4, iron: 3, fertile: 4, fish: 6, forest: 5, hydro: 4 },
  BOL: { gas: 5, gold: 3, iron: 3, fertile: 3, forest: 5 },
  IDN: { oil: 4, gas: 5, coal: 8, copper: 5, gold: 4, bauxite: 5, fertile: 8, fish: 8, forest: 9, hydro: 5 },
  MYS: { oil: 5, gas: 6, fertile: 6, fish: 6, forest: 8 },
  AUS: { iron: 10, coal: 8, gas: 7, oil: 3, copper: 6, gold: 7, bauxite: 8, fertile: 5, fish: 5, forest: 4 },
  CHN: { coal: 10, iron: 6, copper: 4, gold: 4, oil: 3, gas: 3, fertile: 7, fish: 7, hydro: 8, forest: 4 },
  IND: { coal: 9, iron: 6, bauxite: 5, copper: 2, gold: 2, fertile: 7, fish: 5, hydro: 4, forest: 4 },
  ZAF: { coal: 7, iron: 6, gold: 6, copper: 3, fertile: 4, fish: 3, forest: 3 },
  UKR: { iron: 7, coal: 5, fertile: 8, gas: 2, forest: 3 },
  POL: { coal: 7, copper: 5, fertile: 6, forest: 5 },
  DEU: { coal: 4, fertile: 7, forest: 5, hydro: 2 },
  FRA: { fertile: 8, hydro: 5, forest: 5, iron: 2 },
  ESP: { fertile: 7, fish: 6, forest: 4, copper: 3 },
  ITA: { fertile: 6, fish: 5, gas: 2, hydro: 4, forest: 4 },
  SWE: { iron: 7, copper: 4, gold: 3, forest: 10, hydro: 7, fertile: 3 },
  FIN: { forest: 10, copper: 3, gold: 2, hydro: 5, fertile: 2 },
  TUR: { coal: 3, copper: 3, gold: 3, fertile: 7, hydro: 4, forest: 4, fish: 4 },
  EGY: { oil: 4, gas: 6, fertile: 4, fish: 3, gold: 2 },
  PAK: { fertile: 6, gas: 4, coal: 3, hydro: 4, copper: 2 },
  BGD: { fertile: 6, gas: 4, fish: 5 },
  VNM: { coal: 4, oil: 3, gas: 3, fertile: 8, fish: 7, forest: 6, hydro: 5 },
  THA: { fertile: 7, fish: 6, gas: 3, forest: 5, hydro: 3 },
  PHL: { copper: 3, gold: 3, fertile: 6, fish: 7, forest: 5, hydro: 3 },
  MMR: { gas: 5, oil: 2, fertile: 6, forest: 8, fish: 5, hydro: 5 },
  PRK: { coal: 4, iron: 4, gold: 2, hydro: 5, forest: 4 },
  KOR: { fertile: 4, fish: 6, forest: 5, hydro: 2 },
  JPN: { fish: 9, forest: 8, hydro: 5, fertile: 4 },
  NZL: { fertile: 7, fish: 7, hydro: 8, forest: 6, gas: 2 },
  GRL: { fish: 6, gold: 3, iron: 2, hydro: 3 },
  ISL: { fish: 8, hydro: 10, fertile: 2 },
  NLD: { fertile: 7, gas: 5, fish: 5 },
  DNK: { fertile: 7, fish: 6 },
  IRL: { fertile: 7, fish: 6, forest: 3 },
  BEL: { fertile: 5, fish: 4 },
  CHE: { hydro: 8, forest: 5, fertile: 4 },
  AUT: { hydro: 7, forest: 8, iron: 2, fertile: 5 },
  CZE: { coal: 4, forest: 5, fertile: 6 },
  SVK: { forest: 6, fertile: 5, iron: 2 },
  HUN: { fertile: 7, bauxite: 4, forest: 4 },
  ROU: { oil: 3, gas: 4, fertile: 7, forest: 6, hydro: 4 },
  BGR: { fertile: 6, copper: 3, coal: 3, forest: 5, hydro: 3 },
  GRC: { fertile: 5, fish: 6, bauxite: 3, forest: 3 },
  SRB: { copper: 3, coal: 3, fertile: 5, forest: 5 },
  HRV: { fertile: 5, fish: 5, forest: 5 },
  BIH: { forest: 6, coal: 2, iron: 2, hydro: 4 },
  ALB: { oil: 2, hydro: 5, fertile: 4, forest: 4 },
  MKD: { fertile: 4, forest: 4, hydro: 3 },
  SVN: { forest: 6, fertile: 4, hydro: 3 },
  MNE: { forest: 6, bauxite: 3, hydro: 5 },
  XKX: { coal: 3, fertile: 3, forest: 3 },
  MDA: { fertile: 7, forest: 3 },
  BLR: { forest: 6, fertile: 6 },
  LTU: { fertile: 6, forest: 5 },
  LVA: { forest: 7, fertile: 5 },
  EST: { forest: 7, fertile: 4 },
  GEO: { hydro: 6, fertile: 5, forest: 5, copper: 2 },
  ARM: { copper: 3, gold: 2, hydro: 3, fertile: 3 },
  SYR: { oil: 3, gas: 3, fertile: 4 },
  LBN: { fertile: 4, fish: 3 },
  JOR: { fertile: 2, gas: 1 },
  ISR: { gas: 4, fertile: 3, fish: 3 },
  PSE: { fertile: 2, gas: 2 },
  YEM: { oil: 3, gas: 3, fertile: 2, fish: 5 },
  BHR: { oil: 5, gas: 4, fish: 2 },
  MRT: { iron: 5, gold: 3, fish: 5, fertile: 2 },
  MAR: { fertile: 5, fish: 6, gold: 2 },
  TUN: { fertile: 5, oil: 2, fish: 4 },
  SDN: { fertile: 4, gold: 3, oil: 2 },
  SSD: { oil: 3, fertile: 4 },
  ETH: { fertile: 6, gold: 2, hydro: 6 },
  ERI: { gold: 2, fish: 3, fertile: 2 },
  SOM: { fish: 5, fertile: 2 },
  DJI: { fish: 3 },
  KEN: { fertile: 6, fish: 4, hydro: 3 },
  TZA: { gold: 5, fertile: 6, fish: 5, forest: 5, hydro: 4 },
  UGA: { fertile: 6, fish: 4, hydro: 4, forest: 4 },
  RWA: { fertile: 5, gold: 2, hydro: 4 },
  BDI: { fertile: 5, gold: 2, hydro: 3 },
  COD: { copper: 8, gold: 6, fertile: 6, forest: 10, hydro: 8 },
  COG: { oil: 5, forest: 9, fertile: 4 },
  GAB: { oil: 5, forest: 9, iron: 3 },
  CMR: { oil: 3, fertile: 5, forest: 7, hydro: 5 },
  TCD: { oil: 4, fertile: 3 },
  CAF: { gold: 3, forest: 7, fertile: 3 },
  GNQ: { oil: 5, gas: 5, forest: 7 },
  AGO: { oil: 7, gas: 3, fertile: 5, forest: 6, hydro: 5 },
  ZMB: { copper: 8, coal: 2, fertile: 5, hydro: 5, forest: 4 },
  ZWE: { gold: 4, fertile: 5, coal: 2, forest: 3 },
  MOZ: { gas: 4, coal: 2, fertile: 5, fish: 4, hydro: 5, forest: 5 },
  MWI: { fertile: 5, hydro: 4, forest: 4 },
  NAM: { gold: 3, copper: 3, fish: 5, fertile: 2 },
  BWA: { gold: 2, coal: 2, fertile: 2 },
  LSO: { hydro: 4, fertile: 2 },
  SWZ: { fertile: 3, forest: 4 },
  MDG: { fertile: 5, fish: 6, forest: 6, hydro: 4 },
  MUS: { fertile: 4, fish: 4 },
  SEN: { fish: 6, fertile: 5, gold: 2 },
  GHA: { gold: 6, oil: 2, fertile: 5, forest: 5, hydro: 4 },
  CIV: { fertile: 8, forest: 7, oil: 2, hydro: 4 },
  NGA2: {},
  MLI: { gold: 5, fertile: 3 },
  BFA: { gold: 4, fertile: 3 },
  NER: { fertile: 1, gold: 2 },
  GIN: { bauxite: 9, iron: 5, gold: 3, hydro: 5 },
  GNB: { fish: 4, fertile: 3 },
  SLE: { gold: 2, fertile: 4, fish: 4 },
  LBR: { iron: 3, gold: 2, forest: 6, fertile: 4 },
  TGO: { fertile: 4, fish: 3 },
  BEN: { fertile: 5, fish: 3 },
  GMB: { fish: 4, fertile: 3 },
  CPV: { fish: 5 },
  AFG: { gold: 2, copper: 3, iron: 2, fertile: 3, hydro: 4 },
  TJK: { hydro: 8, fertile: 3, gold: 2 },
  UZB: { gold: 4, gas: 3, fertile: 5, copper: 2 },
  KGZ: { gold: 4, hydro: 6, fertile: 3 },
  MNG: { coal: 5, copper: 6, gold: 4, fertile: 2 },
  NPL: { hydro: 7, fertile: 4, forest: 5 },
  BTN: { hydro: 6, forest: 5, fertile: 3 },
  LKA: { fertile: 6, fish: 5, hydro: 3 },
  MDV: { fish: 7 },
  FJI: { fish: 6, forest: 5, fertile: 4 },
  PNG: { gold: 5, copper: 5, gas: 4, forest: 9, fish: 6, fertile: 5 },
  SLB: { fish: 6, forest: 7 },
  VUT: { fish: 5, forest: 5, fertile: 4 },
  WSM: { fish: 5, fertile: 4 },
  TON: { fish: 5, fertile: 4 },
  KIR: { fish: 4 },
  FSM: { fish: 5 },
  MHL: { fish: 5 },
  PLW: { fish: 5 },
  NRU: { fish: 3 },
  TUV: { fish: 4 },
  CUB: { fertile: 6, fish: 5 },
  DOM: { fertile: 6, fish: 5, gold: 2 },
  HTI: { fertile: 4, fish: 3 },
  JAM: { bauxite: 5, fertile: 5, fish: 4 },
  TTO: { oil: 4, gas: 5, fish: 4 },
  BRB: { fish: 4, fertile: 3 },
  BHS: { fish: 5 },
  BLZ: { fertile: 5, fish: 5, forest: 5 },
  GTM: { fertile: 6, gold: 2, fish: 4, forest: 5, hydro: 3 },
  HND: { fertile: 5, gold: 2, forest: 5, hydro: 3 },
  SLV: { fertile: 5, hydro: 3 },
  NIC: { fertile: 5, gold: 3, fish: 4, forest: 5, hydro: 3 },
  CRI: { fertile: 6, fish: 5, hydro: 5, forest: 5 },
  PAN: { fertile: 5, fish: 6, forest: 5, hydro: 4 },
  GUY: { gold: 4, bauxite: 4, forest: 8, fertile: 4 },
  SUR: { bauxite: 4, gold: 3, forest: 9, fertile: 3 },
  PRY: { fertile: 7, hydro: 9, forest: 5 },
  URY: { fertile: 8, fish: 5, hydro: 3 },
};

/** Hydropower potential from a river/mountain terrain. */
export const HYDRO_TERRAIN: Record<string, number> = {
  mountain: 0.8,
  hills: 0.5,
  forest: 0.3,
  plains: 0.2,
  rainforest: 0.6,
  desert: 0.02,
  tundra: 0.2,
};

/** Deposit abundance for a province: country level × terrain suitability. */
export function depositFor(
  iso3: string,
  kind: DepositKind,
  terrain: string,
  coastal: boolean,
): number {
  const res = COUNTRY_RESOURCES[iso3] ?? {};
  let base = res[kind] ?? 0;
  if (kind === "hydro") base = Math.max(base, 0) * (HYDRO_TERRAIN[terrain] ?? 0.2);
  if (kind === "fertile") {
    const t = terrain === "plains" ? 1 : terrain === "hills" ? 0.6 : terrain === "rainforest" ? 0.7 : terrain === "forest" ? 0.5 : 0.12;
    base = (base ?? 0) * t;
  }
  if (kind === "forest") {
    const t = terrain === "forest" ? 1 : terrain === "rainforest" ? 1 : terrain === "hills" ? 0.5 : terrain === "tundra" ? 0.3 : 0.12;
    base = (base ?? 0) * t;
  }
  if (kind === "fish") base = coastal ? (base ?? 0) : 0;
  return base;
}
