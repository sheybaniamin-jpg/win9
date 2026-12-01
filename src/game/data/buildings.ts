/**
 * Buildings: the real production chains.
 *
 * Every chain starts at a primary sector that needs a natural resource (a
 * deposit or a terrain type), and each step adds value:
 *
 *   forestry ──▶ sawmill ──▶ furniture / paper
 *   iron mine ─▶ smelter ──▶ steel mill ─▶ machinery / vehicles / arms
 *   bauxite ──▶ alumina/aluminium ─▶ vehicles / electronics
 *   oil well ─▶ refinery ─▶ plastics / chemicals
 *   gas well ─▶ power plant ─▶ electricity (feeds every factory)
 *   farm ─▶ mill ─▶ food processing
 *   cotton farm ─▶ textile mill ─▶ clothing
 *
 * `outputs` and `inputs` are per *day* at full staffing.
 */

import type { GoodId } from "./goods";

export type BuildingCategory =
  | "primary"
  | "energy"
  | "heavy"
  | "light"
  | "consumer"
  | "military"
  | "infrastructure";

export type TerrainReq = "plains" | "hills" | "forest" | "rainforest" | "desert" | "mountain" | "tundra" | "coast";

export interface Building {
  id: string;
  name: string;
  nameFa: string;
  category: BuildingCategory;
  /** construction cost, USD (2024 prices) */
  cost: number;
  buildDays: number;
  /** jobs created (people) */
  jobs: number;
  inputs: { good: GoodId; qty: number }[];
  outputs: { good: GoodId; qty: number }[];
  /** USD/day upkeep */
  maintenance: number;
  /** MWh/day needed */
  power: number;
  /** natural resource the site must have */
  resource?: ResourceKind;
  /** terrain the site must have (any of) */
  terrain?: TerrainReq[];
  /** tech id required */
  tech?: string;
  /** infrastructure points it adds */
  infra: number;
  /** pollution / unrest contribution 0..1 */
  pollution: number;
  descFa: string;
}

export type ResourceKind =
  | "iron"
  | "coal"
  | "oil"
  | "gas"
  | "copper"
  | "bauxite"
  | "gold"
  | "forest"
  | "fertile"
  | "fish"
  | "hydro";

const B = (b: Building): Building => b;

export const BUILDINGS: Building[] = [
  // ------------------------------------------------------------ primary: farming
  B({
    id: "farm", name: "Grain farm", nameFa: "کشتزار غله", category: "primary",
    cost: 240_000, buildDays: 45, jobs: 180,
    inputs: [{ good: "fertilizer", qty: 0.4 }],
    outputs: [{ good: "grain", qty: 34 }, { good: "maize", qty: 12 }],
    maintenance: 380, power: 1, resource: "fertile", infra: 1, pollution: 0.05,
    descFa: "گندم و ذرت تولید می‌کند؛ به زمین حاصلخیز و کود نیاز دارد.",
  }),
  B({
    id: "ricePaddy", name: "Rice paddy", nameFa: "شالیزار", category: "primary",
    cost: 260_000, buildDays: 50, jobs: 220,
    inputs: [{ good: "fertilizer", qty: 0.3 }],
    outputs: [{ good: "rice", qty: 26 }],
    maintenance: 400, power: 1, terrain: ["plains", "rainforest"], infra: 1, pollution: 0.05,
    descFa: "برنج تولید می‌کند؛ در زمین پست و پرآب بازده بالایی دارد.",
  }),
  B({
    id: "orchard", name: "Orchard & market garden", nameFa: "باغ و سبزی‌کاری", category: "primary",
    cost: 190_000, buildDays: 40, jobs: 130,
    inputs: [],
    outputs: [{ good: "fruit", qty: 22 }],
    maintenance: 300, power: 0, terrain: ["plains", "hills"], infra: 1, pollution: 0.02,
    descFa: "میوه و سبزی تولید می‌کند.",
  }),
  B({
    id: "ranch", name: "Cattle ranch", nameFa: "دامداری", category: "primary",
    cost: 320_000, buildDays: 55, jobs: 90,
    inputs: [{ good: "maize", qty: 18 }],
    outputs: [{ good: "meat", qty: 5.5 }],
    maintenance: 460, power: 1, terrain: ["plains", "hills"], infra: 1, pollution: 0.12,
    descFa: "گوشت و لبنیات تولید می‌کند؛ به ذرت نیاز دارد.",
  }),
  B({
    id: "sugarPlantation", name: "Sugar plantation", nameFa: "نیشکر", category: "primary",
    cost: 210_000, buildDays: 45, jobs: 200,
    inputs: [],
    outputs: [{ good: "sugar", qty: 7 }],
    maintenance: 350, power: 1, terrain: ["plains", "rainforest"], infra: 1, pollution: 0.04,
    descFa: "شکر تولید می‌کند.",
  }),
  B({
    id: "cottonFarm", name: "Cotton farm", nameFa: "پنبه‌زار", category: "primary",
    cost: 220_000, buildDays: 45, jobs: 190,
    inputs: [{ good: "fertilizer", qty: 0.5 }],
    outputs: [{ good: "cotton", qty: 3.2 }],
    maintenance: 360, power: 1, terrain: ["plains", "desert"], infra: 1, pollution: 0.06,
    descFa: "پنبه تولید می‌کند؛ پایهٔ صنعت نساجی است.",
  }),
  B({
    id: "fishery", name: "Fishing harbour", nameFa: "بندر ماهیگیری", category: "primary",
    cost: 280_000, buildDays: 50, jobs: 160,
    inputs: [],
    outputs: [{ good: "fish", qty: 5.5 }],
    maintenance: 420, power: 1, resource: "fish", infra: 1, pollution: 0.05,
    descFa: "ماهی تولید می‌کند؛ فقط در استان‌های ساحلی.",
  }),

  // ------------------------------------------------------------ primary: timber
  B({
    id: "forestry", name: "Forestry camp", nameFa: "چوب‌بری", category: "primary",
    cost: 160_000, buildDays: 35, jobs: 120,
    inputs: [],
    outputs: [{ good: "timber", qty: 46 }],
    maintenance: 260, power: 0, terrain: ["forest", "rainforest"], infra: 1, pollution: 0.03,
    descFa: "چوب خام برداشت می‌کند؛ ابتدای زنجیرهٔ چوب.",
  }),
  B({
    id: "sawmill", name: "Sawmill", nameFa: "کارخانهٔ الوار", category: "light",
    cost: 340_000, buildDays: 50, jobs: 140,
    inputs: [{ good: "timber", qty: 44 }],
    outputs: [{ good: "lumber", qty: 17 }],
    maintenance: 520, power: 6, infra: 1, pollution: 0.08,
    descFa: "چوب خام را به الوار تبدیل می‌کند.",
  }),
  B({
    id: "furnitureFactory", name: "Furniture factory", nameFa: "کارخانهٔ مبلمان", category: "consumer",
    cost: 460_000, buildDays: 65, jobs: 170,
    inputs: [{ good: "lumber", qty: 13 }, { good: "plastics", qty: 0.4 }],
    outputs: [{ good: "furniture", qty: 5.4 }],
    maintenance: 700, power: 9, infra: 1, pollution: 0.07,
    descFa: "از الوار مبلمان می‌سازد.",
  }),
  B({
    id: "paperMill", name: "Pulp & paper mill", nameFa: "کارخانهٔ کاغذ", category: "light",
    cost: 720_000, buildDays: 80, jobs: 210,
    inputs: [{ good: "timber", qty: 52 }, { good: "chemicals", qty: 3.2 }],
    outputs: [{ good: "paper", qty: 14 }],
    maintenance: 980, power: 22, infra: 2, pollution: 0.25,
    descFa: "از چوب کاغذ تولید می‌کند.",
  }),

  // ------------------------------------------------------------ primary: mining
  B({
    id: "ironMine", name: "Iron ore mine", nameFa: "معدن سنگ آهن", category: "primary",
    cost: 520_000, buildDays: 70, jobs: 260,
    inputs: [],
    outputs: [{ good: "ironOre", qty: 78 }],
    maintenance: 760, power: 14, resource: "iron", infra: 1, pollution: 0.22,
    descFa: "سنگ آهن استخراج می‌کند (نیاز به ذخیرهٔ آهن).",
  }),
  B({
    id: "coalMine", name: "Coal mine", nameFa: "معدن زغال‌سنگ", category: "primary",
    cost: 480_000, buildDays: 65, jobs: 320,
    inputs: [],
    outputs: [{ good: "coal", qty: 165 }],
    maintenance: 700, power: 12, resource: "coal", infra: 1, pollution: 0.3,
    descFa: "زغال‌سنگ استخراج می‌کند.",
  }),
  B({
    id: "copperMine", name: "Copper mine", nameFa: "معدن مس", category: "primary",
    cost: 640_000, buildDays: 80, jobs: 220,
    inputs: [],
    outputs: [{ good: "copper", qty: 2.4 }],
    maintenance: 900, power: 16, resource: "copper", infra: 1, pollution: 0.26,
    descFa: "مس استخراج می‌کند.",
  }),
  B({
    id: "bauxiteMine", name: "Bauxite mine", nameFa: "معدن بوکسیت", category: "primary",
    cost: 540_000, buildDays: 70, jobs: 190,
    inputs: [],
    outputs: [{ good: "bauxite", qty: 9.5 }],
    maintenance: 780, power: 14, resource: "bauxite", infra: 1, pollution: 0.2,
    descFa: "بوکسیت استخراج می‌کند.",
  }),
  B({
    id: "goldMine", name: "Gold mine", nameFa: "معدن طلا", category: "primary",
    cost: 780_000, buildDays: 90, jobs: 150,
    inputs: [],
    outputs: [{ good: "gold", qty: 0.028 }],
    maintenance: 1100, power: 20, resource: "gold", infra: 1, pollution: 0.18,
    descFa: "طلا استخراج می‌کند؛ ذخایر ارزی کشور را تقویت می‌کند.",
  }),

  // ------------------------------------------------------------ energy
  B({
    id: "oilWell", name: "Oil well", nameFa: "چاه نفت", category: "energy",
    cost: 860_000, buildDays: 85, jobs: 130,
    inputs: [],
    outputs: [{ good: "oil", qty: 46 }],
    maintenance: 1150, power: 10, resource: "oil", infra: 1, pollution: 0.35,
    descFa: "نفت خام استخراج می‌کند.",
  }),
  B({
    id: "gasWell", name: "Gas well", nameFa: "چاه گاز", category: "energy",
    cost: 780_000, buildDays: 80, jobs: 110,
    inputs: [],
    outputs: [{ good: "gas", qty: 60 }],
    maintenance: 1000, power: 8, resource: "gas", infra: 1, pollution: 0.25,
    descFa: "گاز طبیعی استخراج می‌کند.",
  }),
  B({
    id: "coalPlant", name: "Coal power station", nameFa: "نیروگاه زغال‌سنگ", category: "energy",
    cost: 940_000, buildDays: 90, jobs: 200,
    inputs: [{ good: "coal", qty: 120 }],
    outputs: [{ good: "electricity", qty: 340 }],
    maintenance: 1250, power: 0, infra: 2, pollution: 0.5,
    descFa: "از زغال‌سنگ برق تولید می‌کند.",
  }),
  B({
    id: "gasPlant", name: "Gas power station", nameFa: "نیروگاه گازی", category: "energy",
    cost: 820_000, buildDays: 80, jobs: 150,
    inputs: [{ good: "gas", qty: 70 }],
    outputs: [{ good: "electricity", qty: 360 }],
    maintenance: 1050, power: 0, infra: 2, pollution: 0.3,
    descFa: "از گاز برق تولید می‌کند.",
  }),
  B({
    id: "hydroPlant", name: "Hydroelectric dam", nameFa: "نیروگاه برق‌آبی", category: "energy",
    cost: 1_450_000, buildDays: 140, jobs: 120,
    inputs: [],
    outputs: [{ good: "electricity", qty: 300 }],
    maintenance: 900, power: 0, resource: "hydro", infra: 3, pollution: 0.05,
    descFa: "برق پاک تولید می‌کند؛ نیاز به رودخانهٔ پرآب دارد.",
  }),
  B({
    id: "refinery", name: "Oil refinery", nameFa: "پالایشگاه نفت", category: "heavy",
    cost: 1_350_000, buildDays: 120, jobs: 300,
    inputs: [{ good: "oil", qty: 44 }],
    outputs: [{ good: "plastics", qty: 6.5 }, { good: "chemicals", qty: 7 }],
    maintenance: 1750, power: 34, infra: 3, pollution: 0.45,
    descFa: "نفت را به مواد شیمیایی و پلاستیک تبدیل می‌کند.",
  }),

  // ------------------------------------------------------------ heavy industry
  B({
    id: "steelMill", name: "Steel mill", nameFa: "کارخانهٔ فولاد", category: "heavy",
    cost: 1_180_000, buildDays: 110, jobs: 420,
    inputs: [{ good: "ironOre", qty: 70 }, { good: "coal", qty: 36 }],
    outputs: [{ good: "steel", qty: 34 }],
    maintenance: 1550, power: 46, infra: 3, pollution: 0.55,
    descFa: "سنگ آهن و زغال را به فولاد تبدیل می‌کند.",
  }),
  B({
    id: "aluminiumSmelter", name: "Aluminium smelter", nameFa: "کارخانهٔ آلومینیوم", category: "heavy",
    cost: 1_260_000, buildDays: 115, jobs: 280,
    inputs: [{ good: "bauxite", qty: 8.5 }, { good: "electricity", qty: 55 }],
    outputs: [{ good: "aluminium", qty: 2.6 }],
    maintenance: 1650, power: 58, infra: 2, pollution: 0.4,
    descFa: "بوکسیت را به آلومینیوم تبدیل می‌کند؛ برق زیادی می‌خواهد.",
  }),
  B({
    id: "cementPlant", name: "Cement plant", nameFa: "کارخانهٔ سیمان", category: "heavy",
    cost: 620_000, buildDays: 75, jobs: 240,
    inputs: [{ good: "coal", qty: 42 }],
    outputs: [{ good: "cement", qty: 190 }],
    maintenance: 850, power: 20, infra: 2, pollution: 0.42,
    descFa: "سیمان تولید می‌کند؛ پایهٔ ساختمان‌سازی.",
  }),
  B({
    id: "chemicalPlant", name: "Chemical plant", nameFa: "کارخانهٔ شیمیایی", category: "heavy",
    cost: 980_000, buildDays: 95, jobs: 260,
    inputs: [{ good: "gas", qty: 26 }, { good: "oil", qty: 9 }],
    outputs: [{ good: "chemicals", qty: 15 }, { good: "fertilizer", qty: 12 }],
    maintenance: 1350, power: 30, infra: 2, pollution: 0.4,
    descFa: "مواد شیمیایی و کود تولید می‌کند.",
  }),
  B({
    id: "fertilizerPlant", name: "Fertiliser plant", nameFa: "کارخانهٔ کود", category: "heavy",
    cost: 720_000, buildDays: 85, jobs: 190,
    inputs: [{ good: "gas", qty: 32 }],
    outputs: [{ good: "fertilizer", qty: 34 }],
    maintenance: 1000, power: 22, infra: 1, pollution: 0.35,
    descFa: "کود شیمیایی تولید می‌کند؛ بازده کشاورزی را بالا می‌برد.",
  }),

  // ------------------------------------------------------------ light & consumer
  B({
    id: "foodPlant", name: "Food processing plant", nameFa: "کارخانهٔ صنایع غذایی", category: "light",
    cost: 480_000, buildDays: 60, jobs: 190,
    inputs: [{ good: "maize", qty: 22 }, { good: "sugar", qty: 1.6 }],
    outputs: [{ good: "meat", qty: 1.6 }, { good: "fruit", qty: 9 }],
    maintenance: 720, power: 14, infra: 1, pollution: 0.15,
    descFa: "محصولات کشاورزی را فرآوری می‌کند.",
  }),
  B({
    id: "textileMill", name: "Textile mill", nameFa: "کارخانهٔ نساجی", category: "light",
    cost: 520_000, buildDays: 65, jobs: 340,
    inputs: [{ good: "cotton", qty: 2.9 }, { good: "chemicals", qty: 1.2 }],
    outputs: [{ good: "textiles", qty: 4.1 }],
    maintenance: 760, power: 16, infra: 1, pollution: 0.18,
    descFa: "پنبه را به پارچه تبدیل می‌کند.",
  }),
  B({
    id: "clothingFactory", name: "Garment factory", nameFa: "کارخانهٔ پوشاک", category: "consumer",
    cost: 380_000, buildDays: 50, jobs: 520,
    inputs: [{ good: "textiles", qty: 1.5 }],
    outputs: [{ good: "clothing", qty: 210 }],
    maintenance: 620, power: 8, infra: 1, pollution: 0.08,
    descFa: "از پارچه پوشاک می‌دوزد؛ نیروی کار زیاد می‌خواهد.",
  }),
  B({
    id: "machineryPlant", name: "Machinery plant", nameFa: "کارخانهٔ ماشین‌سازی", category: "heavy",
    cost: 1_050_000, buildDays: 100, jobs: 360,
    inputs: [{ good: "steel", qty: 26 }, { good: "copper", qty: 0.6 }],
    outputs: [{ good: "machinery", qty: 5.6 }],
    maintenance: 1400, power: 30, infra: 2, pollution: 0.25, tech: "heavy_industry_1",
    descFa: "ماشین‌آلات صنعتی می‌سازد؛ به فناوری صنعت سنگین نیاز دارد.",
  }),
  B({
    id: "autoPlant", name: "Vehicle factory", nameFa: "کارخانهٔ خودروسازی", category: "heavy",
    cost: 1_750_000, buildDays: 140, jobs: 620,
    inputs: [{ good: "steel", qty: 34 }, { good: "aluminium", qty: 4 }, { good: "machinery", qty: 1.2 }],
    outputs: [{ good: "vehicles", qty: 12 }],
    maintenance: 2100, power: 44, infra: 3, pollution: 0.3, tech: "mass_production",
    descFa: "خودرو تولید می‌کند؛ زنجیرهٔ فولاد و آلومینیوم را کامل می‌کند.",
  }),
  B({
    id: "electronicsPlant", name: "Electronics plant", nameFa: "کارخانهٔ الکترونیک", category: "heavy",
    cost: 1_950_000, buildDays: 150, jobs: 480,
    inputs: [{ good: "copper", qty: 1.1 }, { good: "aluminium", qty: 1.4 }, { good: "plastics", qty: 2.2 }],
    outputs: [{ good: "electronics", qty: 3.4 }],
    maintenance: 2350, power: 52, infra: 3, pollution: 0.2, tech: "electronics_1",
    descFa: "محصولات الکترونیکی تولید می‌کند.",
  }),
  B({
    id: "pharmaPlant", name: "Pharmaceutical plant", nameFa: "کارخانهٔ داروسازی", category: "consumer",
    cost: 1_120_000, buildDays: 105, jobs: 290,
    inputs: [{ good: "chemicals", qty: 4.2 }, { good: "plastics", qty: 0.8 }],
    outputs: [{ good: "pharma", qty: 0.34 }],
    maintenance: 1500, power: 24, infra: 2, pollution: 0.12, tech: "medicine_1",
    descFa: "دارو تولید می‌کند؛ کیفیت زندگی را بالا می‌برد.",
  }),
  B({
    id: "armsPlant", name: "Arms factory", nameFa: "کارخانهٔ تسلیحات", category: "military",
    cost: 1_480_000, buildDays: 130, jobs: 520,
    inputs: [{ good: "steel", qty: 22 }, { good: "chemicals", qty: 4 }, { good: "machinery", qty: 1 }],
    outputs: [{ good: "arms", qty: 1.35 }],
    maintenance: 1900, power: 38, infra: 2, pollution: 0.28, tech: "armaments_1",
    descFa: "تجهیزات نظامی تولید می‌کند؛ ارتش به آن وابسته است.",
  }),

  // ------------------------------------------------------------ infrastructure
  B({
    id: "port", name: "Trade port", nameFa: "بندر تجاری", category: "infrastructure",
    cost: 1_240_000, buildDays: 120, jobs: 340,
    inputs: [],
    outputs: [],
    maintenance: 900, power: 6, terrain: ["coast"], infra: 6, pollution: 0.08,
    descFa: "هزینهٔ حمل دریایی را پایین می‌آورد و ظرفیت تجارت را زیاد می‌کند.",
  }),
  B({
    id: "railHub", name: "Railway hub", nameFa: "مرکز راه‌آهن", category: "infrastructure",
    cost: 980_000, buildDays: 110, jobs: 260,
    inputs: [{ good: "steel", qty: 8 }],
    outputs: [],
    maintenance: 620, power: 4, infra: 8, pollution: 0.05,
    descFa: "زیرساخت و سرعت جابه‌جایی ارتش را زیاد می‌کند.",
  }),
  B({
    id: "researchLab", name: "Research institute", nameFa: "پژوهشکده", category: "infrastructure",
    cost: 860_000, buildDays: 90, jobs: 150,
    inputs: [],
    outputs: [],
    maintenance: 1250, power: 12, infra: 2, pollution: 0.02,
    descFa: "سرعت پژوهش را بالا می‌برد.",
  }),
  B({
    id: "hospital", name: "Hospital", nameFa: "بیمارستان", category: "infrastructure",
    cost: 540_000, buildDays: 70, jobs: 240,
    inputs: [{ good: "pharma", qty: 0.05 }],
    outputs: [],
    maintenance: 700, power: 8, infra: 1, pollution: 0.02,
    descFa: "بهداشت و امید به زندگی را بالا می‌برد.",
  }),
  B({
    id: "school", name: "School", nameFa: "مدرسه", category: "infrastructure",
    cost: 320_000, buildDays: 55, jobs: 120,
    inputs: [],
    outputs: [],
    maintenance: 420, power: 2, infra: 1, pollution: 0,
    descFa: "سواد و بهره‌وری نیروی کار را بالا می‌برد.",
  }),
  B({
    id: "fort", name: "Fortifications", nameFa: "استحکامات", category: "military",
    cost: 460_000, buildDays: 60, jobs: 60,
    inputs: [{ good: "cement", qty: 9 }],
    outputs: [],
    maintenance: 380, power: 2, infra: 1, pollution: 0.03,
    descFa: "دفاع استان را تقویت می‌کند.",
  }),
];

export const BUILDING_BY_ID: Record<string, Building> = Object.fromEntries(
  BUILDINGS.map((b) => [b.id, b]),
);

export const BUILDING_CATEGORY_FA: Record<BuildingCategory, string> = {
  primary: "مواد اولیه",
  energy: "انرژی",
  heavy: "صنعت سنگین",
  light: "صنعت سبک",
  consumer: "مصرفی",
  military: "نظامی",
  infrastructure: "زیرساخت",
};

export const BUILDING_CATEGORY_EN: Record<BuildingCategory, string> = {
  primary: "Primary",
  energy: "Energy",
  heavy: "Heavy industry",
  light: "Light industry",
  consumer: "Consumer",
  military: "Military",
  infrastructure: "Infrastructure",
};
