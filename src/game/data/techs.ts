/** Technology tree. Effects feed straight into economy, military and quality of life. */

export type TechCategory =
  | "agriculture"
  | "energy"
  | "industry"
  | "military"
  | "medicine"
  | "computing"
  | "infrastructure"
  | "economics";

export interface Tech {
  id: string;
  name: string;
  nameFa: string;
  category: TechCategory;
  /** research cost in "research points" (≈ 1 per million people per year at base) */
  cost: number;
  year: number;
  requires: string[];
  effectsFa: string;
  effects: {
    growth?: number;
    productivity?: number;
    literacy?: number;
    health?: number;
    mobilisation?: number;
    combat?: number;
    research?: number;
    powerOutput?: number;
    tradeCapacity?: number;
    foodYield?: number;
  };
  unlocksBuildings?: string[];
  unlocksUnits?: string[];
}

const T = (t: Tech): Tech => t;

export const TECHS: Tech[] = [
  // agriculture
  T({ id: "fertiliser_1", name: "Chemical fertilisers", nameFa: "کود شیمیایی", category: "agriculture", cost: 900, year: 1913, requires: [], effectsFa: "بازده کشاورزی +۱۵٪", effects: { foodYield: 0.15 } }),
  T({ id: "mechanised_farming", name: "Mechanised farming", nameFa: "کشاورزی مکانیزه", category: "agriculture", cost: 2200, year: 1925, requires: ["fertiliser_1"], effectsFa: "بازده کشاورزی +۲۰٪", effects: { foodYield: 0.2 } }),
  T({ id: "green_revolution", name: "Green revolution", nameFa: "انقلاب سبز", category: "agriculture", cost: 6800, year: 1960, requires: ["mechanised_farming"], effectsFa: "بازده کشاورزی +۴۰٪", effects: { foodYield: 0.4 } }),
  T({ id: "precision_agriculture", name: "Precision agriculture", nameFa: "کشاورزی دقیق", category: "agriculture", cost: 14000, year: 1995, requires: ["green_revolution"], effectsFa: "بازده کشاورزی +۲۵٪", effects: { foodYield: 0.25 } }),

  // industry
  T({ id: "heavy_industry_1", name: "Heavy industry", nameFa: "صنعت سنگین", category: "industry", cost: 1500, year: 1900, requires: [], effectsFa: "ماشین‌سازی و فولادسازی", effects: { productivity: 0.06 }, unlocksBuildings: ["machineryPlant"] }),
  T({ id: "assembly_line", name: "Assembly line", nameFa: "خط مونتاژ", category: "industry", cost: 2600, year: 1913, requires: ["heavy_industry_1"], effectsFa: "بهره‌وری صنعت +۱۵٪", effects: { productivity: 0.15 } }),
  T({ id: "mass_production", name: "Mass production", nameFa: "تولید انبوه", category: "industry", cost: 5200, year: 1930, requires: ["assembly_line"], effectsFa: "خودروسازی و +۲۰٪ بهره‌وری", effects: { productivity: 0.2 }, unlocksBuildings: ["autoPlant"] }),
  T({ id: "automation", name: "Industrial automation", nameFa: "اتوماسیون صنعتی", category: "industry", cost: 11500, year: 1965, requires: ["mass_production"], effectsFa: "بهره‌وری +۲۵٪", effects: { productivity: 0.25 } }),
  T({ id: "robotics", name: "Robotics", nameFa: "رباتیک", category: "industry", cost: 19000, year: 1985, requires: ["automation"], effectsFa: "بهره‌وری +۳۰٪", effects: { productivity: 0.3 } }),

  // energy
  T({ id: "steam_power", name: "Steam power", nameFa: "نیروی بخار", category: "energy", cost: 700, year: 1880, requires: [], effectsFa: "خروجی نیروگاه +۱۰٪", effects: { powerOutput: 0.1 } }),
  T({ id: "electrification", name: "Electrification", nameFa: "برق‌رسانی", category: "energy", cost: 2000, year: 1920, requires: ["steam_power"], effectsFa: "خروجی نیروگاه +۲۰٪", effects: { powerOutput: 0.2 } }),
  T({ id: "nuclear_power", name: "Nuclear power", nameFa: "نیروی هسته‌ای", category: "energy", cost: 9800, year: 1955, requires: ["electrification"], effectsFa: "خروجی نیروگاه +۳۵٪", effects: { powerOutput: 0.35 } }),
  T({ id: "renewables", name: "Renewable energy", nameFa: "انرژی تجدیدپذیر", category: "energy", cost: 16000, year: 1990, requires: ["nuclear_power"], effectsFa: "خروجی نیروگاه +۳۰٪ و آلودگی کمتر", effects: { powerOutput: 0.3 } }),

  // infrastructure
  T({ id: "railways_1", name: "Railways", nameFa: "راه‌آهن", category: "infrastructure", cost: 1100, year: 1850, requires: [], effectsFa: "ظرفیت تجارت +۱۰٪", effects: { tradeCapacity: 0.1 } }),
  T({ id: "motorways", name: "Motorways", nameFa: "بزرگراه", category: "infrastructure", cost: 3400, year: 1935, requires: ["railways_1"], effectsFa: "ظرفیت تجارت +۱۵٪", effects: { tradeCapacity: 0.15 } }),
  T({ id: "containerisation", name: "Container shipping", nameFa: "حمل با کانتینر", category: "infrastructure", cost: 7200, year: 1965, requires: ["motorways"], effectsFa: "ظرفیت تجارت +۳۰٪", effects: { tradeCapacity: 0.3 } }),
  T({ id: "internet_logistics", name: "Digital logistics", nameFa: "لجستیک دیجیتال", category: "infrastructure", cost: 15000, year: 1995, requires: ["containerisation"], effectsFa: "ظرفیت تجارت +۲۵٪", effects: { tradeCapacity: 0.25 } }),

  // medicine
  T({ id: "medicine_1", name: "Modern medicine", nameFa: "پزشکی نوین", category: "medicine", cost: 1300, year: 1900, requires: [], effectsFa: "سلامت +۱۰٪ و داروسازی", effects: { health: 0.1 }, unlocksBuildings: ["pharmaPlant"] }),
  T({ id: "antibiotics", name: "Antibiotics", nameFa: "آنتی‌بیوتیک", category: "medicine", cost: 2900, year: 1940, requires: ["medicine_1"], effectsFa: "سلامت +۲۰٪", effects: { health: 0.2 } }),
  T({ id: "vaccination", name: "Mass vaccination", nameFa: "واکسیناسیون همگانی", category: "medicine", cost: 6400, year: 1960, requires: ["antibiotics"], effectsFa: "سلامت +۲۰٪", effects: { health: 0.2 } }),
  T({ id: "modern_surgery", name: "Modern surgery", nameFa: "جراحی نوین", category: "medicine", cost: 12000, year: 1985, requires: ["vaccination"], effectsFa: "سلامت +۱۵٪", effects: { health: 0.15 } }),

  // military
  T({ id: "motorisation", name: "Motorisation", nameFa: "موتوری‌سازی", category: "military", cost: 1800, year: 1925, requires: [], effectsFa: "لشکر موتوری", effects: { combat: 0.05 }, unlocksUnits: ["motorised"] }),
  T({ id: "armour_1", name: "Armoured warfare", nameFa: "جنگ زرهی", category: "military", cost: 3200, year: 1935, requires: ["motorisation"], effectsFa: "لشکر زرهی", effects: { combat: 0.1 }, unlocksUnits: ["armour"] }),
  T({ id: "aviation_1", name: "Military aviation", nameFa: "هوانوردی نظامی", category: "military", cost: 3600, year: 1930, requires: [], effectsFa: "جناح جنگنده", effects: { combat: 0.08 }, unlocksUnits: ["fighterWing"] }),
  T({ id: "aviation_2", name: "Strategic bombing", nameFa: "بمباران استراتژیک", category: "military", cost: 6200, year: 1940, requires: ["aviation_1"], effectsFa: "جناح بمب‌افکن", effects: { combat: 0.12 }, unlocksUnits: ["bomberWing"] }),
  T({ id: "navy_1", name: "Steel navies", nameFa: "نیروی دریایی فولادی", category: "military", cost: 3000, year: 1900, requires: [], effectsFa: "ناوشکن", effects: { combat: 0.05 }, unlocksUnits: ["destroyer"] }),
  T({ id: "navy_2", name: "Submarine warfare", nameFa: "جنگ زیردریایی", category: "military", cost: 5400, year: 1915, requires: ["navy_1"], effectsFa: "زیردریایی", effects: { combat: 0.08 }, unlocksUnits: ["submarine"] }),
  T({ id: "navy_3", name: "Carrier operations", nameFa: "عملیات ناو هواپیمابر", category: "military", cost: 16000, year: 1945, requires: ["navy_2", "aviation_1"], effectsFa: "گروه ناو هواپیمابر", effects: { combat: 0.15 }, unlocksUnits: ["carrier"] }),
  T({ id: "amphibious", name: "Amphibious operations", nameFa: "عملیات آبی‌خاکی", category: "military", cost: 4600, year: 1935, requires: ["navy_1"], effectsFa: "تفنگدار دریایی", effects: { combat: 0.06 }, unlocksUnits: ["marines"] }),
  T({ id: "armaments_1", name: "Industrial armaments", nameFa: "تسلیحات صنعتی", category: "military", cost: 2200, year: 1890, requires: [], effectsFa: "کارخانهٔ تسلیحات", effects: { combat: 0.05 }, unlocksBuildings: ["armsPlant"] }),
  T({ id: "air_defence", name: "Air defence", nameFa: "پدافند هوایی", category: "military", cost: 7000, year: 1950, requires: ["aviation_1"], effectsFa: "دفاع +۱۵٪", effects: { combat: 0.1 } }),
  T({ id: "missiles", name: "Ballistic missiles", nameFa: "موشک بالستیک", category: "military", cost: 14500, year: 1960, requires: ["aviation_2"], effectsFa: "حمله +۲۰٪", effects: { combat: 0.2 } }),

  // computing
  T({ id: "radio", name: "Radio", nameFa: "رادیو", category: "computing", cost: 1000, year: 1920, requires: [], effectsFa: "پژوهش +۵٪", effects: { research: 0.05 } }),
  T({ id: "computers_1", name: "Computers", nameFa: "رایانه", category: "computing", cost: 5600, year: 1950, requires: ["radio"], effectsFa: "پژوهش +۱۲٪", effects: { research: 0.12 } }),
  T({ id: "electronics_1", name: "Electronics industry", nameFa: "صنعت الکترونیک", category: "computing", cost: 6600, year: 1955, requires: ["computers_1"], effectsFa: "کارخانهٔ الکترونیک", effects: { research: 0.08 }, unlocksBuildings: ["electronicsPlant"] }),
  T({ id: "microchips", name: "Microchips", nameFa: "ریزتراشه", category: "computing", cost: 13000, year: 1975, requires: ["electronics_1"], effectsFa: "پژوهش +۲۰٪", effects: { research: 0.2 } }),
  T({ id: "internet", name: "Internet", nameFa: "اینترنت", category: "computing", cost: 17500, year: 1990, requires: ["microchips"], effectsFa: "پژوهش +۲۰٪", effects: { research: 0.2 } }),

  // economics
  T({ id: "central_banking", name: "Central banking", nameFa: "بانکداری مرکزی", category: "economics", cost: 1200, year: 1900, requires: [], effectsFa: "کنترل تورم بهتر", effects: { growth: 0.03 } }),
  T({ id: "welfare_state", name: "Welfare state", nameFa: "دولت رفاه", category: "economics", cost: 4200, year: 1945, requires: ["central_banking"], effectsFa: "ناآرامی −۱۰٪", effects: { growth: 0.02, literacy: 0.05 } }),
  T({ id: "trade_liberalisation", name: "Trade liberalisation", nameFa: "آزادسازی تجارت", category: "economics", cost: 5000, year: 1970, requires: ["central_banking"], effectsFa: "ظرفیت تجارت +۲۰٪", effects: { tradeCapacity: 0.2 } }),
  T({ id: "digital_finance", name: "Digital finance", nameFa: "مالیهٔ دیجیتال", category: "economics", cost: 15000, year: 2000, requires: ["trade_liberalisation", "internet"], effectsFa: "رشد +۱۰٪", effects: { growth: 0.1, tradeCapacity: 0.1 } }),
];

export const TECH_BY_ID: Record<string, Tech> = Object.fromEntries(TECHS.map((t) => [t.id, t]));

export const TECH_CATEGORY_FA: Record<TechCategory, string> = {
  agriculture: "کشاورزی",
  energy: "انرژی",
  industry: "صنعت",
  military: "نظامی",
  medicine: "پزشکی",
  computing: "رایانه",
  infrastructure: "زیرساخت",
  economics: "اقتصاد",
};

export const TECH_CATEGORY_EN: Record<TechCategory, string> = {
  agriculture: "Agriculture",
  energy: "Energy",
  industry: "Industry",
  military: "Military",
  medicine: "Medicine",
  computing: "Computing",
  infrastructure: "Infrastructure",
  economics: "Economics",
};
