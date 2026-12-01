/**
 * Real-world goods catalogue.
 *
 * `worldPrice` is the real 2024 world market price in USD per `unit`, taken from
 * commodity benchmarks (World Bank "Pink Sheet", LME, ICE, FAO). The simulation
 * treats these as the *reference* price: actual prices move away from them with
 * supply/demand (elasticities below), war, tariffs and embargoes.
 *
 * Elasticities are literature values (short-run): food is inelastic, metals and
 * luxury goods are elastic, oil is very inelastic.
 */

export type GoodId =
  // agriculture
  | "grain"
  | "maize"
  | "rice"
  | "meat"
  | "fish"
  | "fruit"
  | "sugar"
  | "cotton"
  // wood chain
  | "timber"
  | "lumber"
  | "furniture"
  | "paper"
  // energy & mining
  | "coal"
  | "oil"
  | "gas"
  | "electricity"
  | "ironOre"
  | "copper"
  | "bauxite"
  | "gold"
  // heavy industry
  | "steel"
  | "aluminium"
  | "cement"
  | "chemicals"
  | "plastics"
  | "fertilizer"
  // manufacturing
  | "machinery"
  | "vehicles"
  | "electronics"
  | "textiles"
  | "clothing"
  | "pharma"
  | "arms";

export type GoodCategory =
  | "food"
  | "raw"
  | "energy"
  | "wood"
  | "metal"
  | "chemical"
  | "industrial"
  | "consumer"
  | "military";

export interface Good {
  id: GoodId;
  name: string;
  nameFa: string;
  category: GoodCategory;
  unit: string;
  unitFa: string;
  /** USD per unit, world reference price */
  worldPrice: number;
  /** 1936 price for the historical scenario, USD per unit */
  price1936: number;
  /** price elasticity of demand (positive magnitude) */
  demandElasticity: number;
  /** price elasticity of supply (positive magnitude) */
  supplyElasticity: number;
  /** fraction of a country's consumption that is "essential" (0..1) */
  essential: number;
  /** physical per-capita yearly demand at world average income (units/person) */
  perCapita: number;
  /** income elasticity: how demand scales with GDP per capita */
  incomeElasticity: number;
  /** bulk goods are expensive to ship: tariff-equivalent transport cost per 1000 km */
  freightPer1000km: number;
  color: string;
}

const G = (g: Good): Good => g;

export const GOODS: Good[] = [
  G({
    id: "grain", name: "Wheat & grain", nameFa: "گندم و غلات", category: "food",
    unit: "t", unitFa: "تن", worldPrice: 250, price1936: 55,
    demandElasticity: 0.25, supplyElasticity: 0.45, essential: 0.95,
    perCapita: 0.115, incomeElasticity: 0.05, freightPer1000km: 18, color: "#d8b465",
  }),
  G({
    id: "maize", name: "Maize & feed", nameFa: "ذرت و خوراک دام", category: "food",
    unit: "t", unitFa: "تن", worldPrice: 205, price1936: 42,
    demandElasticity: 0.35, supplyElasticity: 0.55, essential: 0.6,
    perCapita: 0.11, incomeElasticity: 0.15, freightPer1000km: 16, color: "#c9a94f",
  }),
  G({
    id: "rice", name: "Rice", nameFa: "برنج", category: "food",
    unit: "t", unitFa: "تن", worldPrice: 520, price1936: 80,
    demandElasticity: 0.3, supplyElasticity: 0.4, essential: 0.8,
    perCapita: 0.075, incomeElasticity: 0.1, freightPer1000km: 20, color: "#e8e2c9",
  }),
  G({
    id: "meat", name: "Meat & dairy", nameFa: "گوشت و لبنیات", category: "food",
    unit: "t", unitFa: "تن", worldPrice: 2450, price1936: 320,
    demandElasticity: 0.9, supplyElasticity: 0.5, essential: 0.3,
    perCapita: 0.043, incomeElasticity: 0.65, freightPer1000km: 55, color: "#b06a5a",
  }),
  G({
    id: "fish", name: "Fish", nameFa: "ماهی", category: "food",
    unit: "t", unitFa: "تن", worldPrice: 1950, price1936: 220,
    demandElasticity: 0.8, supplyElasticity: 0.35, essential: 0.2,
    perCapita: 0.021, incomeElasticity: 0.55, freightPer1000km: 60, color: "#5d9ec4",
  }),
  G({
    id: "fruit", name: "Fruit & vegetables", nameFa: "میوه و سبزیجات", category: "food",
    unit: "t", unitFa: "تن", worldPrice: 880, price1936: 95,
    demandElasticity: 0.7, supplyElasticity: 0.6, essential: 0.45,
    perCapita: 0.09, incomeElasticity: 0.35, freightPer1000km: 45, color: "#8fb95a",
  }),
  G({
    id: "sugar", name: "Sugar", nameFa: "شکر", category: "food",
    unit: "t", unitFa: "تن", worldPrice: 590, price1936: 70,
    demandElasticity: 0.4, supplyElasticity: 0.55, essential: 0.5,
    perCapita: 0.024, incomeElasticity: 0.3, freightPer1000km: 22, color: "#efd9d5",
  }),
  G({
    id: "cotton", name: "Cotton", nameFa: "پنبه", category: "raw",
    unit: "t", unitFa: "تن", worldPrice: 1780, price1936: 210,
    demandElasticity: 0.6, supplyElasticity: 0.6, essential: 0.1,
    perCapita: 0.005, incomeElasticity: 0.4, freightPer1000km: 25, color: "#f2eee6",
  }),
  G({
    id: "timber", name: "Timber (raw)", nameFa: "چوب خام", category: "wood",
    unit: "m³", unitFa: "مترمکعب", worldPrice: 82, price1936: 12,
    demandElasticity: 0.5, supplyElasticity: 0.45, essential: 0.1,
    perCapita: 0.4, incomeElasticity: 0.5, freightPer1000km: 30, color: "#7a5b3a",
  }),
  G({
    id: "lumber", name: "Lumber & boards", nameFa: "الوار و تخته", category: "wood",
    unit: "m³", unitFa: "مترمکعب", worldPrice: 210, price1936: 28,
    demandElasticity: 0.55, supplyElasticity: 0.5, essential: 0.1,
    perCapita: 0.25, incomeElasticity: 0.6, freightPer1000km: 34, color: "#9b7449",
  }),
  G({
    id: "furniture", name: "Furniture", nameFa: "مبلمان", category: "consumer",
    unit: "unit", unitFa: "عدد", worldPrice: 420, price1936: 45,
    demandElasticity: 1.2, supplyElasticity: 0.7, essential: 0.05,
    perCapita: 0.04, incomeElasticity: 1.1, freightPer1000km: 60, color: "#a9793f",
  }),
  G({
    id: "paper", name: "Paper & pulp", nameFa: "کاغذ و خمیر", category: "wood",
    unit: "t", unitFa: "تن", worldPrice: 760, price1936: 90,
    demandElasticity: 0.5, supplyElasticity: 0.5, essential: 0.2,
    perCapita: 0.055, incomeElasticity: 0.75, freightPer1000km: 26, color: "#d6cfc0",
  }),
  G({
    id: "coal", name: "Coal", nameFa: "زغال‌سنگ", category: "energy",
    unit: "t", unitFa: "تن", worldPrice: 125, price1936: 9,
    demandElasticity: 0.45, supplyElasticity: 0.5, essential: 0.35,
    perCapita: 0.45, incomeElasticity: 0.6, freightPer1000km: 12, color: "#4b4b50",
  }),
  G({
    id: "oil", name: "Crude oil", nameFa: "نفت خام", category: "energy",
    unit: "t", unitFa: "تن", worldPrice: 545, price1936: 20,
    demandElasticity: 0.12, supplyElasticity: 0.25, essential: 0.8,
    perCapita: 0.42, incomeElasticity: 0.7, freightPer1000km: 10, color: "#2f3338",
  }),
  G({
    id: "gas", name: "Natural gas", nameFa: "گاز طبیعی", category: "energy",
    unit: "1000m³", unitFa: "هزار مترمکعب", worldPrice: 320, price1936: 6,
    demandElasticity: 0.2, supplyElasticity: 0.3, essential: 0.55,
    perCapita: 0.28, incomeElasticity: 0.75, freightPer1000km: 40, color: "#5e7f9a",
  }),
  G({
    id: "electricity", name: "Electricity", nameFa: "برق", category: "energy",
    unit: "MWh", unitFa: "مگاوات‌ساعت", worldPrice: 95, price1936: 30,
    demandElasticity: 0.25, supplyElasticity: 0.4, essential: 0.9,
    perCapita: 3.1, incomeElasticity: 0.9, freightPer1000km: 200, color: "#e0c14a",
  }),
  G({
    id: "ironOre", name: "Iron ore", nameFa: "سنگ آهن", category: "metal",
    unit: "t", unitFa: "تن", worldPrice: 112, price1936: 8,
    demandElasticity: 0.4, supplyElasticity: 0.45, essential: 0.3,
    perCapita: 0.18, incomeElasticity: 0.7, freightPer1000km: 11, color: "#7d6a5f",
  }),
  G({
    id: "copper", name: "Copper", nameFa: "مس", category: "metal",
    unit: "t", unitFa: "تن", worldPrice: 8900, price1936: 180,
    demandElasticity: 0.5, supplyElasticity: 0.4, essential: 0.2,
    perCapita: 0.0035, incomeElasticity: 0.9, freightPer1000km: 18, color: "#b87333",
  }),
  G({
    id: "bauxite", name: "Bauxite", nameFa: "بوکسیت", category: "metal",
    unit: "t", unitFa: "تن", worldPrice: 480, price1936: 22,
    demandElasticity: 0.5, supplyElasticity: 0.45, essential: 0.1,
    perCapita: 0.0012, incomeElasticity: 0.9, freightPer1000km: 14, color: "#c98d76",
  }),
  G({
    id: "gold", name: "Gold", nameFa: "طلا", category: "metal",
    unit: "kg", unitFa: "کیلوگرم", worldPrice: 72000, price1936: 1400,
    demandElasticity: 1.1, supplyElasticity: 0.25, essential: 0.02,
    perCapita: 0.0000065, incomeElasticity: 1.2, freightPer1000km: 2, color: "#e3c04b",
  }),
  G({
    id: "steel", name: "Steel", nameFa: "فولاد", category: "metal",
    unit: "t", unitFa: "تن", worldPrice: 720, price1936: 60,
    demandElasticity: 0.55, supplyElasticity: 0.55, essential: 0.3,
    perCapita: 0.22, incomeElasticity: 0.85, freightPer1000km: 15, color: "#8c96a3",
  }),
  G({
    id: "aluminium", name: "Aluminium", nameFa: "آلومینیوم", category: "metal",
    unit: "t", unitFa: "تن", worldPrice: 2380, price1936: 280,
    demandElasticity: 0.7, supplyElasticity: 0.5, essential: 0.15,
    perCapita: 0.008, incomeElasticity: 1.0, freightPer1000km: 20, color: "#b9c2cb",
  }),
  G({
    id: "cement", name: "Cement", nameFa: "سیمان", category: "industrial",
    unit: "t", unitFa: "تن", worldPrice: 105, price1936: 9,
    demandElasticity: 0.6, supplyElasticity: 0.6, essential: 0.2,
    perCapita: 0.55, incomeElasticity: 0.7, freightPer1000km: 26, color: "#b8b3a8",
  }),
  G({
    id: "chemicals", name: "Basic chemicals", nameFa: "مواد شیمیایی پایه", category: "chemical",
    unit: "t", unitFa: "تن", worldPrice: 1180, price1936: 150,
    demandElasticity: 0.6, supplyElasticity: 0.5, essential: 0.2,
    perCapita: 0.06, incomeElasticity: 0.85, freightPer1000km: 22, color: "#8fd0c3",
  }),
  G({
    id: "plastics", name: "Plastics", nameFa: "پلاستیک", category: "chemical",
    unit: "t", unitFa: "تن", worldPrice: 1350, price1936: 0,
    demandElasticity: 0.8, supplyElasticity: 0.6, essential: 0.15,
    perCapita: 0.05, incomeElasticity: 1.0, freightPer1000km: 30, color: "#6fa8a0",
  }),
  G({
    id: "fertilizer", name: "Fertiliser", nameFa: "کود شیمیایی", category: "chemical",
    unit: "t", unitFa: "تن", worldPrice: 415, price1936: 40,
    demandElasticity: 0.4, supplyElasticity: 0.5, essential: 0.5,
    perCapita: 0.055, incomeElasticity: 0.4, freightPer1000km: 20, color: "#a9c46c",
  }),
  G({
    id: "machinery", name: "Machinery", nameFa: "ماشین‌آلات", category: "industrial",
    unit: "unit", unitFa: "دستگاه", worldPrice: 5400, price1936: 700,
    demandElasticity: 1.1, supplyElasticity: 0.7, essential: 0.15,
    perCapita: 0.004, incomeElasticity: 1.15, freightPer1000km: 70, color: "#7d8ea1",
  }),
  G({
    id: "vehicles", name: "Vehicles", nameFa: "خودرو", category: "industrial",
    unit: "unit", unitFa: "دستگاه", worldPrice: 21000, price1936: 900,
    demandElasticity: 1.3, supplyElasticity: 0.7, essential: 0.05,
    perCapita: 0.0035, incomeElasticity: 1.35, freightPer1000km: 80, color: "#6b7c92",
  }),
  G({
    id: "electronics", name: "Electronics", nameFa: "الکترونیک", category: "industrial",
    unit: "unit", unitFa: "دستگاه", worldPrice: 14500, price1936: 0,
    demandElasticity: 1.4, supplyElasticity: 0.8, essential: 0.05,
    perCapita: 0.008, incomeElasticity: 1.4, freightPer1000km: 22, color: "#7f6bd0",
  }),
  G({
    id: "textiles", name: "Textiles", nameFa: "منسوجات", category: "consumer",
    unit: "t", unitFa: "تن", worldPrice: 3900, price1936: 420,
    demandElasticity: 0.8, supplyElasticity: 0.65, essential: 0.35,
    perCapita: 0.007, incomeElasticity: 0.7, freightPer1000km: 40, color: "#c78fa4",
  }),
  G({
    id: "clothing", name: "Clothing", nameFa: "پوشاک", category: "consumer",
    unit: "unit", unitFa: "دست", worldPrice: 32, price1936: 4,
    demandElasticity: 0.9, supplyElasticity: 0.75, essential: 0.4,
    perCapita: 2.4, incomeElasticity: 0.85, freightPer1000km: 55, color: "#d093b1",
  }),
  G({
    id: "pharma", name: "Pharmaceuticals", nameFa: "دارو", category: "consumer",
    unit: "t", unitFa: "تن", worldPrice: 24500, price1936: 2600,
    demandElasticity: 0.4, supplyElasticity: 0.55, essential: 0.9,
    perCapita: 0.0009, incomeElasticity: 1.0, freightPer1000km: 30, color: "#8fb3d9",
  }),
  G({
    id: "arms", name: "Arms & ammunition", nameFa: "تجهیزات نظامی", category: "military",
    unit: "t", unitFa: "تن", worldPrice: 28000, price1936: 1800,
    demandElasticity: 0.7, supplyElasticity: 0.45, essential: 0.1,
    perCapita: 0.00025, incomeElasticity: 0.9, freightPer1000km: 35, color: "#9c6b4a",
  }),
];

export const GOOD_BY_ID: Record<GoodId, Good> = Object.fromEntries(
  GOODS.map((g) => [g.id, g]),
) as Record<GoodId, Good>;

export const GOOD_IDS: GoodId[] = GOODS.map((g) => g.id);

export const GOOD_CATEGORY_FA: Record<GoodCategory, string> = {
  food: "خوراک",
  raw: "مواد خام",
  energy: "انرژی",
  wood: "چوب",
  metal: "فلز",
  chemical: "شیمیایی",
  industrial: "صنعتی",
  consumer: "مصرفی",
  military: "نظامی",
};

export const GOOD_CATEGORY_EN: Record<GoodCategory, string> = {
  food: "Food",
  raw: "Raw material",
  energy: "Energy",
  wood: "Timber",
  metal: "Metal",
  chemical: "Chemical",
  industrial: "Industrial",
  consumer: "Consumer",
  military: "Military",
};
