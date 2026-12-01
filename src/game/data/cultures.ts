/**
 * Cultural spheres — the fix for "every country has its own culture".
 *
 * A culture is a *regional sphere*, not a national identity: Iran, Afghanistan
 * and Tajikistan share the Persian sphere; Egypt, Iraq and Morocco the Arab one;
 * Brazil, Mexico and Argentina the Latin American one. Countries are mapped by
 * a table (real, hand-checked) with a language/region fallback so nothing is
 * ever left without one.
 */

export type CultureId =
  | "persian"
  | "arab"
  | "turkic"
  | "kurdish"
  | "slavicEast"
  | "slavicWest"
  | "balkan"
  | "nordic"
  | "germanic"
  | "anglo"
  | "romance"
  | "iberian"
  | "latinAmerican"
  | "chinese"
  | "japanese"
  | "korean"
  | "indian"
  | "southeastAsian"
  | "indonesian"
  | "pacifica"
  | "centralAsian"
  | "caucasian"
  | "maghreb"
  | "subSaharanWest"
  | "subSaharanEast"
  | "hornOfAfrica"
  | "southernAfrican"
  | "malagasy"
  | "caribbean"
  | "pacificIslander"
  | "inuit"
  | "jewish";

export interface Culture {
  id: CultureId;
  name: string;
  nameFa: string;
  /** shared language family, used for diplomacy affinity */
  languageFamily: string;
  /** 0..1 how collectivist vs individualist (affects unrest & welfare demand) */
  collectivism: number;
  /** 0..1 tolerance for authoritarian rule */
  authorityTolerance: number;
  /** 0..1 work ethic / productivity modifier */
  workEthic: number;
  /** 0..1 how much the population accepts war casualties */
  warTolerance: number;
  /** religion ids dominant */
  religions: string[];
  color: string;
}

const C = (c: Culture): Culture => c;

export const CULTURES: Culture[] = [
  C({ id: "persian", name: "Persian", nameFa: "فارسی", languageFamily: "Indo-Iranian", collectivism: 0.6, authorityTolerance: 0.55, workEthic: 0.72, warTolerance: 0.55, religions: ["islamShia", "islamSunni"], color: "#2fb6a6" }),
  C({ id: "arab", name: "Arab", nameFa: "عربی", languageFamily: "Semitic", collectivism: 0.68, authorityTolerance: 0.6, workEthic: 0.6, warTolerance: 0.5, religions: ["islamSunni", "islamShia"], color: "#4fae63" }),
  C({ id: "turkic", name: "Turkic", nameFa: "ترکی", languageFamily: "Turkic", collectivism: 0.62, authorityTolerance: 0.58, workEthic: 0.66, warTolerance: 0.62, religions: ["islamSunni"], color: "#3f95cf" }),
  C({ id: "kurdish", name: "Kurdish", nameFa: "کردی", languageFamily: "Indo-Iranian", collectivism: 0.7, authorityTolerance: 0.4, workEthic: 0.68, warTolerance: 0.7, religions: ["islamSunni"], color: "#c9a227" }),
  C({ id: "slavicEast", name: "East Slavic", nameFa: "اسلاو شرقی", languageFamily: "Slavic", collectivism: 0.72, authorityTolerance: 0.72, workEthic: 0.63, warTolerance: 0.78, religions: ["orthodox"], color: "#8a6fb0" }),
  C({ id: "slavicWest", name: "West Slavic", nameFa: "اسلاو غربی", languageFamily: "Slavic", collectivism: 0.55, authorityTolerance: 0.45, workEthic: 0.72, warTolerance: 0.55, religions: ["catholic"], color: "#9d6ba8" }),
  C({ id: "balkan", name: "Balkan", nameFa: "بالکان", languageFamily: "Slavic", collectivism: 0.6, authorityTolerance: 0.5, workEthic: 0.66, warTolerance: 0.66, religions: ["orthodox", "islamSunni", "catholic"], color: "#a05f6b" }),
  C({ id: "nordic", name: "Nordic", nameFa: "اسکاندیناوی", languageFamily: "Germanic", collectivism: 0.78, authorityTolerance: 0.35, workEthic: 0.78, warTolerance: 0.4, religions: ["protestant"], color: "#5aa9d6" }),
  C({ id: "germanic", name: "Germanic", nameFa: "ژرمنی", languageFamily: "Germanic", collectivism: 0.5, authorityTolerance: 0.5, workEthic: 0.85, warTolerance: 0.6, religions: ["protestant", "catholic"], color: "#7f9bb8" }),
  C({ id: "anglo", name: "Anglophone", nameFa: "آنگلوساکسون", languageFamily: "Germanic", collectivism: 0.32, authorityTolerance: 0.3, workEthic: 0.8, warTolerance: 0.5, religions: ["protestant", "catholic"], color: "#c0705a" }),
  C({ id: "romance", name: "Romance", nameFa: "رومانیک", languageFamily: "Romance", collectivism: 0.45, authorityTolerance: 0.42, workEthic: 0.7, warTolerance: 0.48, religions: ["catholic"], color: "#d08a62" }),
  C({ id: "iberian", name: "Iberian", nameFa: "ایبری", languageFamily: "Romance", collectivism: 0.48, authorityTolerance: 0.45, workEthic: 0.68, warTolerance: 0.48, religions: ["catholic"], color: "#cf7f4e" }),
  C({ id: "latinAmerican", name: "Latin American", nameFa: "آمریکای لاتین", languageFamily: "Romance", collectivism: 0.62, authorityTolerance: 0.55, workEthic: 0.62, warTolerance: 0.5, religions: ["catholic"], color: "#d9a441" }),
  C({ id: "chinese", name: "Chinese", nameFa: "چینی", languageFamily: "Sino-Tibetan", collectivism: 0.8, authorityTolerance: 0.75, workEthic: 0.85, warTolerance: 0.6, religions: ["folkEast", "buddhism"], color: "#c8483f" }),
  C({ id: "japanese", name: "Japanese", nameFa: "ژاپنی", languageFamily: "Japonic", collectivism: 0.85, authorityTolerance: 0.65, workEthic: 0.9, warTolerance: 0.72, religions: ["shinto", "buddhism"], color: "#c55b6a" }),
  C({ id: "korean", name: "Korean", nameFa: "کره‌ای", languageFamily: "Koreanic", collectivism: 0.82, authorityTolerance: 0.65, workEthic: 0.88, warTolerance: 0.72, religions: ["folkEast", "buddhism", "christianity"], color: "#7a86c9" }),
  C({ id: "indian", name: "South Asian", nameFa: "جنوب آسیا", languageFamily: "Indo-Aryan", collectivism: 0.7, authorityTolerance: 0.6, workEthic: 0.7, warTolerance: 0.55, religions: ["hinduism", "islamSunni"], color: "#e08a3c" }),
  C({ id: "southeastAsian", name: "Southeast Asian", nameFa: "جنوب‌شرق آسیا", languageFamily: "Austroasiatic", collectivism: 0.72, authorityTolerance: 0.6, workEthic: 0.72, warTolerance: 0.55, religions: ["buddhism", "islamSunni", "catholic"], color: "#57b98a" }),
  C({ id: "indonesian", name: "Malay-Indonesian", nameFa: "مالایی-اندونزیایی", languageFamily: "Austronesian", collectivism: 0.7, authorityTolerance: 0.6, workEthic: 0.68, warTolerance: 0.5, religions: ["islamSunni"], color: "#3fae93" }),
  C({ id: "pacifica", name: "Oceanian", nameFa: "اقیانوسیه", languageFamily: "Austronesian", collectivism: 0.75, authorityTolerance: 0.5, workEthic: 0.62, warTolerance: 0.45, religions: ["christianity"], color: "#4fb0b8" }),
  C({ id: "centralAsian", name: "Central Asian", nameFa: "آسیای مرکزی", languageFamily: "Turkic", collectivism: 0.72, authorityTolerance: 0.65, workEthic: 0.62, warTolerance: 0.62, religions: ["islamSunni"], color: "#62a9a0" }),
  C({ id: "caucasian", name: "Caucasian", nameFa: "قفقازی", languageFamily: "Kartvelian", collectivism: 0.68, authorityTolerance: 0.5, workEthic: 0.66, warTolerance: 0.68, religions: ["orthodox", "islamSunni"], color: "#8b9d5f" }),
  C({ id: "maghreb", name: "Maghrebi", nameFa: "مغرب عربی", languageFamily: "Semitic", collectivism: 0.66, authorityTolerance: 0.58, workEthic: 0.58, warTolerance: 0.5, religions: ["islamSunni"], color: "#5fa85c" }),
  C({ id: "subSaharanWest", name: "West African", nameFa: "آفریقای غربی", languageFamily: "Niger-Congo", collectivism: 0.74, authorityTolerance: 0.6, workEthic: 0.55, warTolerance: 0.5, religions: ["christianity", "islamSunni", "folkAfrica"], color: "#a87f3f" }),
  C({ id: "subSaharanEast", name: "East African", nameFa: "آفریقای شرقی", languageFamily: "Niger-Congo", collectivism: 0.72, authorityTolerance: 0.6, workEthic: 0.55, warTolerance: 0.5, religions: ["christianity", "islamSunni"], color: "#b08a4a" }),
  C({ id: "hornOfAfrica", name: "Horn of Africa", nameFa: "شاخ آفریقا", languageFamily: "Cushitic", collectivism: 0.7, authorityTolerance: 0.65, workEthic: 0.55, warTolerance: 0.6, religions: ["islamSunni", "christianity"], color: "#b39444" }),
  C({ id: "southernAfrican", name: "Southern African", nameFa: "آفریقای جنوبی", languageFamily: "Niger-Congo", collectivism: 0.7, authorityTolerance: 0.55, workEthic: 0.58, warTolerance: 0.5, religions: ["christianity"], color: "#9a9a4a" }),
  C({ id: "malagasy", name: "Malagasy", nameFa: "مالاگاسی", languageFamily: "Austronesian", collectivism: 0.72, authorityTolerance: 0.55, workEthic: 0.55, warTolerance: 0.45, religions: ["christianity", "folkAfrica"], color: "#a58a53" }),
  C({ id: "caribbean", name: "Caribbean", nameFa: "کارائیب", languageFamily: "Romance", collectivism: 0.62, authorityTolerance: 0.5, workEthic: 0.6, warTolerance: 0.42, religions: ["christianity"], color: "#d8a06a" }),
  C({ id: "pacificIslander", name: "Pacific Islander", nameFa: "جزایر اقیانوس آرام", languageFamily: "Austronesian", collectivism: 0.78, authorityTolerance: 0.5, workEthic: 0.6, warTolerance: 0.45, religions: ["christianity"], color: "#59aec4" }),
  C({ id: "inuit", name: "Arctic", nameFa: "قطبی", languageFamily: "Inuit-Yupik", collectivism: 0.8, authorityTolerance: 0.5, workEthic: 0.62, warTolerance: 0.4, religions: ["christianity"], color: "#8fb8c9" }),
  C({ id: "jewish", name: "Jewish", nameFa: "یهودی", languageFamily: "Semitic", collectivism: 0.55, authorityTolerance: 0.4, workEthic: 0.86, warTolerance: 0.62, religions: ["judaism"], color: "#5f7fc0" }),
];

export const CULTURE_BY_ID: Record<CultureId, Culture> = Object.fromEntries(
  CULTURES.map((c) => [c.id, c]),
) as Record<CultureId, Culture>;

/** Real mapping — hand-checked ISO-3 → cultural sphere. */
export const COUNTRY_CULTURE: Record<string, CultureId> = {
  // Persian sphere
  IRN: "persian", AFG: "persian", TJK: "persian",
  // Arab world
  EGY: "arab", IRQ: "arab", SYR: "arab", LBN: "arab", JOR: "arab", SAU: "arab",
  YEM: "arab", OMN: "arab", ARE: "arab", QAT: "arab", BHR: "arab", KWT: "arab",
  PSE: "arab", LBY: "maghreb", TUN: "maghreb", DZA: "maghreb", MAR: "maghreb",
  MRT: "maghreb", ESH: "maghreb", SOM: "hornOfAfrica", SDN: "arab", DJI: "hornOfAfrica",
  // Turkic
  TUR: "turkic", AZE: "turkic", TKM: "centralAsian", UZB: "centralAsian",
  KAZ: "centralAsian", KGZ: "centralAsian", MNG: "centralAsian",
  // Caucasus
  GEO: "caucasian", ARM: "caucasian",
  // Kurdish-majority areas are modelled as a culture that appears inside
  // IRQ/IRN/TUR/SYR provinces (see province culture assignment in the sim)
  // East Slavic
  RUS: "slavicEast", UKR: "slavicEast", BLR: "slavicEast", MDA: "romance",
  // West Slavic
  POL: "slavicWest", CZE: "slavicWest", SVK: "slavicWest",
  // Balkans
  SRB: "balkan", HRV: "balkan", BIH: "balkan", MNE: "balkan", MKD: "balkan",
  SVN: "balkan", ALB: "balkan", BGR: "balkan", GRC: "balkan", ROU: "romance",
  XKX: "balkan", KOS: "balkan",
  // Nordic
  SWE: "nordic", NOR: "nordic", DNK: "nordic", FIN: "nordic", ISL: "nordic",
  // Germanic
  DEU: "germanic", AUT: "germanic", CHE: "germanic", NLD: "germanic",
  LUX: "germanic", LIE: "germanic", BEL: "germanic",
  // Anglophone
  USA: "anglo", GBR: "anglo", CAN: "anglo", AUS: "anglo", NZL: "anglo",
  IRL: "anglo", MLT: "anglo",
  // Romance
  FRA: "romance", ITA: "romance", SMR: "romance", MCO: "romance", AND: "romance",
  // Iberian
  ESP: "iberian", PRT: "iberian",
  // Latin America
  BRA: "latinAmerican", ARG: "latinAmerican", CHL: "latinAmerican",
  COL: "latinAmerican", PER: "latinAmerican", VEN: "latinAmerican",
  ECU: "latinAmerican", BOL: "latinAmerican", PRY: "latinAmerican",
  URY: "latinAmerican", GUY: "latinAmerican", SUR: "caribbean",
  MEX: "latinAmerican", GTM: "latinAmerican", BLZ: "caribbean",
  HND: "latinAmerican", SLV: "latinAmerican", NIC: "latinAmerican",
  CRI: "latinAmerican", PAN: "latinAmerican",
  // Caribbean
  CUB: "caribbean", DOM: "caribbean", HTI: "caribbean", JAM: "caribbean",
  PRI: "caribbean", TTO: "caribbean", BRB: "caribbean", BHS: "caribbean",
  GRD: "caribbean", LCA: "caribbean", VCT: "caribbean", KNA: "caribbean",
  ATG: "caribbean", DMA: "caribbean",
  // Chinese sphere
  CHN: "chinese", TWN: "chinese", HKG: "chinese", MAC: "chinese",
  // Japan / Korea
  JPN: "japanese", KOR: "korean", PRK: "korean",
  // South Asia
  IND: "indian", PAK: "indian", BGD: "indian", LKA: "indian", NPL: "indian",
  BTN: "indian", MDV: "indian",
  // Southeast Asia
  VNM: "southeastAsian", LAO: "southeastAsian", KHM: "southeastAsian",
  THA: "southeastAsian", MMR: "southeastAsian",
  MYS: "indonesian", IDN: "indonesian", PHL: "indonesian", BRN: "indonesian",
  TLS: "indonesian", SGP: "chinese",
  // Oceania
  PNG: "pacificIslander", SLB: "pacificIslander", VUT: "pacificIslander",
  FJI: "pacificIslander", FSM: "pacificIslander", PLW: "pacificIslander",
  MHL: "pacificIslander", KIR: "pacificIslander", NRU: "pacificIslander",
  TUV: "pacificIslander", WSM: "pacificIslander", TON: "pacificIslander",
  NZL2: "pacifica",
  // Jewish
  ISR: "jewish",
  // Africa
  NGA: "subSaharanWest", GHA: "subSaharanWest", CIV: "subSaharanWest",
  SEN: "subSaharanWest", MLI: "subSaharanWest", BFA: "subSaharanWest",
  NER: "subSaharanWest", GIN: "subSaharanWest", GNB: "subSaharanWest",
  SLE: "subSaharanWest", LBR: "subSaharanWest", TGO: "subSaharanWest",
  BEN: "subSaharanWest", GMB: "subSaharanWest", CPV: "subSaharanWest",
  CMR: "subSaharanWest", TCD: "subSaharanWest", CAF: "subSaharanWest",
  GAB: "subSaharanWest", COG: "subSaharanWest", COD: "subSaharanWest",
  GNQ: "subSaharanWest", AGO: "subSaharanWest",
  ETH: "hornOfAfrica", ERI: "hornOfAfrica", SSD: "hornOfAfrica",
  KEN: "subSaharanEast", TZA: "subSaharanEast", UGA: "subSaharanEast",
  RWA: "subSaharanEast", BDI: "subSaharanEast", MOZ: "subSaharanEast",
  MWI: "subSaharanEast", ZMB: "subSaharanEast", ZWE: "subSaharanEast",
  ZAF: "southernAfrican", NAM: "southernAfrican", BWA: "southernAfrican",
  LSO: "southernAfrican", SWZ: "southernAfrican", MDG: "malagasy",
  MUS: "indian", SYC: "subSaharanEast", COM: "subSaharanEast",
  // Arctic / dependencies
  GRL: "inuit", FRO: "nordic",
  ATF: "subSaharanEast", // French Southern Lands
  // Pacific dependencies
  GUM: "pacificIslander", ASM: "pacificIslander", MNP: "pacificIslander",
  PYF: "pacificIslander", NCL: "pacificIslander", WLF: "pacificIslander",
  COK: "pacificIslander", NIU: "pacificIslander", PCN: "anglo",
  // Caribbean dependencies
  ABW: "caribbean", CUW: "caribbean", SXM: "caribbean", MAF: "caribbean",
  BLM: "caribbean", VGB: "caribbean", VIR: "caribbean", AIA: "caribbean",
  MSR: "caribbean", TCA: "caribbean", CYM: "caribbean", BMU: "anglo",
  FLK: "anglo", SHN: "anglo", IOT: "anglo",
  // Europe dependencies
  GIB: "anglo", JEY: "anglo", GGY: "anglo", IMN: "anglo", ALA: "nordic",
  SJM: "nordic", SPM: "romance",
  // Antarctica-adjacent
  HMD: "anglo", NFK: "anglo", ATG2: "anglo",
};

/** Region/language fallback so *every* country resolves to a real culture. */
export function cultureFor(iso3: string, region?: string, subregion?: string, language?: string): CultureId {
  const mapped = COUNTRY_CULTURE[iso3];
  if (mapped) return mapped;
  const lang = (language || "").toLowerCase();
  if (lang.includes("persian") || lang.includes("farsi") || lang === "fas") return "persian";
  if (lang.includes("arabic") || lang === "ara") return "arab";
  if (lang.includes("turk") || lang === "tur" || lang === "aze") return "turkic";
  if (lang.includes("russian") || lang === "rus") return "slavicEast";
  if (lang.includes("chinese") || lang === "zho" || lang === "cmn") return "chinese";
  if (lang.includes("japanese") || lang === "jpn") return "japanese";
  if (lang.includes("korean") || lang === "kor") return "korean";
  if (lang.includes("english") || lang === "eng") return "anglo";
  if (lang.includes("spanish") || lang === "spa") return "latinAmerican";
  if (lang.includes("portuguese") || lang === "por") return "latinAmerican";
  if (lang.includes("french") || lang === "fra") return "romance";
  if (lang.includes("hindi") || lang === "hin" || lang.includes("urdu") || lang === "urd") return "indian";
  if (lang.includes("indonesian") || lang === "ind" || lang.includes("malay") || lang === "msa") return "indonesian";
  if (lang.includes("amharic") || lang === "amh" || lang.includes("somali") || lang === "som") return "hornOfAfrica";
  if (lang.includes("swahili") || lang === "swa") return "subSaharanEast";
  if (lang === "heb") return "jewish";
  if (lang === "sqi") return "balkan";
  if (lang === "kat") return "caucasian";
  const sub = (subregion || "").toLowerCase();
  if (sub.includes("northern europe")) return "nordic";
  if (sub.includes("western europe")) return "germanic";
  if (sub.includes("southern europe")) return "romance";
  if (sub.includes("eastern europe")) return "slavicWest";
  if (sub.includes("central asia")) return "centralAsian";
  if (sub.includes("western asia")) return "arab";
  if (sub.includes("south-eastern asia")) return "southeastAsian";
  if (sub.includes("southern asia")) return "indian";
  if (sub.includes("eastern asia")) return "chinese";
  if (sub.includes("northern africa")) return "maghreb";
  if (sub.includes("western africa")) return "subSaharanWest";
  if (sub.includes("middle africa")) return "subSaharanWest";
  if (sub.includes("eastern africa")) return "subSaharanEast";
  if (sub.includes("southern africa")) return "southernAfrican";
  if (sub.includes("caribbean")) return "caribbean";
  if (sub.includes("central america")) return "latinAmerican";
  if (sub.includes("south america")) return "latinAmerican";
  if (sub.includes("north america")) return "anglo";
  if (sub.includes("polynesia") || sub.includes("melanesia") || sub.includes("micronesia")) return "pacificIslander";
  if (sub.includes("australia") || sub.includes("new zealand")) return "anglo";
  return "anglo";
}
