/**
 * Military catalogue — real 20th/21st-century formations.
 *
 * `manpower` is how many soldiers a unit holds; recruitment costs manpower from
 * the country's pool (see simulation/Military.ts), equipment from the arms
 * stockpile and money from the treasury.
 */

import type { GoodId } from "./goods";

export type UnitBranch = "infantry" | "armour" | "artillery" | "air" | "naval" | "support";

export interface UnitType {
  id: string;
  name: string;
  nameFa: string;
  branch: UnitBranch;
  /** soldiers per unit */
  manpower: number;
  /** USD to raise and equip one unit */
  cost: number;
  trainDays: number;
  /** equipment needed to raise it: goods and quantity */
  equipment: { good: GoodId; qty: number }[];
  /** daily upkeep USD */
  upkeep: number;
  attack: number;
  defence: number;
  /** km/day on friendly rail, and off-road */
  speed: number;
  /** supply tonnage per day */
  supply: number;
  /** air/naval units do not hold ground */
  holdsGround: boolean;
  /** needs a coastal province */
  coastal?: boolean;
  tech?: string;
  descFa: string;
}

const U = (u: UnitType): UnitType => u;

export const UNIT_TYPES: UnitType[] = [
  U({
    id: "infantry", name: "Infantry division", nameFa: "لشکر پیاده‌نظام", branch: "infantry",
    manpower: 12_000, cost: 4_200_000, trainDays: 90,
    equipment: [{ good: "arms", qty: 900 }, { good: "clothing", qty: 12_000 }],
    upkeep: 26_000, attack: 10, defence: 14, speed: 22, supply: 32,
    holdsGround: true,
    descFa: "هستهٔ هر ارتش؛ ارزان، پرتعداد و در دفاع قوی.",
  }),
  U({
    id: "motorised", name: "Motorised division", nameFa: "لشکر موتوری", branch: "infantry",
    manpower: 11_000, cost: 7_800_000, trainDays: 110,
    equipment: [{ good: "arms", qty: 950 }, { good: "vehicles", qty: 380 }],
    upkeep: 44_000, attack: 15, defence: 15, speed: 55, supply: 52,
    holdsGround: true, tech: "motorisation",
    descFa: "پیاده‌نظام سریع؛ برای ضدحمله و پوشش خطوط طولانی.",
  }),
  U({
    id: "armour", name: "Armoured division", nameFa: "لشکر زرهی", branch: "armour",
    manpower: 9_500, cost: 16_500_000, trainDays: 150,
    equipment: [{ good: "arms", qty: 1_400 }, { good: "vehicles", qty: 620 }, { good: "steel", qty: 2_200 }],
    upkeep: 92_000, attack: 30, defence: 17, speed: 48, supply: 95,
    holdsGround: true, tech: "armour_1",
    descFa: "نیروی ضربه‌زن؛ در دشت و بیابان بهترین کارایی را دارد.",
  }),
  U({
    id: "artillery", name: "Artillery brigade", nameFa: "تیپ توپخانه", branch: "artillery",
    manpower: 6_000, cost: 6_400_000, trainDays: 80,
    equipment: [{ good: "arms", qty: 1_100 }, { good: "machinery", qty: 40 }],
    upkeep: 38_000, attack: 22, defence: 8, speed: 18, supply: 48,
    holdsGround: false,
    descFa: "پشتیبانی آتش؛ حملهٔ دشمن را قبل از رسیدن به خط می‌شکند.",
  }),
  U({
    id: "marines", name: "Marine brigade", nameFa: "تیپ تفنگدار دریایی", branch: "infantry",
    manpower: 5_000, cost: 9_200_000, trainDays: 130,
    equipment: [{ good: "arms", qty: 620 }, { good: "vehicles", qty: 90 }],
    upkeep: 52_000, attack: 18, defence: 13, speed: 30, supply: 30,
    holdsGround: true, coastal: true, tech: "amphibious",
    descFa: "برای پیاده‌سازی از دریا؛ پایهٔ حملهٔ آبی‌خاکی.",
  }),
  U({
    id: "specialForces", name: "Special forces group", nameFa: "گروه نیروهای ویژه", branch: "infantry",
    manpower: 1_200, cost: 5_400_000, trainDays: 160,
    equipment: [{ good: "arms", qty: 220 }, { good: "pharma", qty: 3 }],
    upkeep: 34_000, attack: 16, defence: 16, speed: 40, supply: 9,
    holdsGround: true,
    descFa: "عملیات پشت خطوط دشمن و خرابکاری؛ گران ولی کارآمد.",
  }),
  U({
    id: "fighterWing", name: "Fighter wing", nameFa: "جناح جنگنده", branch: "air",
    manpower: 1_800, cost: 22_000_000, trainDays: 200,
    equipment: [{ good: "electronics", qty: 90 }, { good: "machinery", qty: 60 }],
    upkeep: 130_000, attack: 26, defence: 6, speed: 900, supply: 22,
    holdsGround: false, tech: "aviation_1",
    descFa: "برتری هوایی؛ بدون آن، پشتیبانی زمینی و بمباران ممکن نیست.",
  }),
  U({
    id: "bomberWing", name: "Bomber wing", nameFa: "جناح بمب‌افکن", branch: "air",
    manpower: 2_200, cost: 34_000_000, trainDays: 230,
    equipment: [{ good: "electronics", qty: 130 }, { good: "machinery", qty: 110 }],
    upkeep: 190_000, attack: 34, defence: 4, speed: 780, supply: 34,
    holdsGround: false, tech: "aviation_2",
    descFa: "بمباران صنعت و زیرساخت دشمن؛ روحیهٔ غیرنظامی را می‌شکند.",
  }),
  U({
    id: "destroyer", name: "Destroyer flotilla", nameFa: "ناوگروه ناوشکن", branch: "naval",
    manpower: 2_400, cost: 28_000_000, trainDays: 210,
    equipment: [{ good: "steel", qty: 4_800 }, { good: "electronics", qty: 40 }],
    upkeep: 165_000, attack: 20, defence: 18, speed: 55, supply: 40,
    holdsGround: false, coastal: true, tech: "navy_1",
    descFa: "کنترل دریایی و اسکورت مسیرهای تجاری.",
  }),
  U({
    id: "submarine", name: "Submarine flotilla", nameFa: "ناوگروه زیردریایی", branch: "naval",
    manpower: 1_400, cost: 31_000_000, trainDays: 220,
    equipment: [{ good: "steel", qty: 3_200 }, { good: "electronics", qty: 70 }],
    upkeep: 148_000, attack: 24, defence: 8, speed: 40, supply: 26,
    holdsGround: false, coastal: true, tech: "navy_2",
    descFa: "قطع خطوط تجاری و محاصرهٔ دریایی دشمن.",
  }),
  U({
    id: "carrier", name: "Carrier group", nameFa: "گروه ناو هواپیمابر", branch: "naval",
    manpower: 5_200, cost: 120_000_000, trainDays: 400,
    equipment: [{ good: "steel", qty: 26_000 }, { good: "electronics", qty: 260 }, { good: "machinery", qty: 190 }],
    upkeep: 620_000, attack: 44, defence: 26, speed: 50, supply: 120,
    holdsGround: false, coastal: true, tech: "navy_3",
    descFa: "قدرت تصرف دریا در هر نقطهٔ جهان؛ بسیار گران.",
  }),
  U({
    id: "engineers", name: "Engineer regiment", nameFa: "هنگ مهندسی", branch: "support",
    manpower: 2_600, cost: 3_100_000, trainDays: 70,
    equipment: [{ good: "machinery", qty: 70 }, { good: "cement", qty: 400 }],
    upkeep: 21_000, attack: 4, defence: 9, speed: 20, supply: 18,
    holdsGround: false,
    descFa: "ساخت استحکامات و بازسازی پل و راه‌آهن.",
  }),
  U({
    id: "logistics", name: "Logistics corps", nameFa: "سپاه پشتیبانی", branch: "support",
    manpower: 4_000, cost: 3_800_000, trainDays: 60,
    equipment: [{ good: "vehicles", qty: 520 }],
    upkeep: 29_000, attack: 1, defence: 5, speed: 45, supply: 190,
    holdsGround: false,
    descFa: "ظرفیت تدارکاتی جبهه را زیاد می‌کند؛ بی‌آن، ارتش گرسنه می‌ماند.",
  }),
];

export const UNIT_BY_ID: Record<string, UnitType> = Object.fromEntries(
  UNIT_TYPES.map((u) => [u.id, u]),
);

export const BRANCH_FA: Record<UnitBranch, string> = {
  infantry: "پیاده",
  armour: "زرهی",
  artillery: "توپخانه",
  air: "هوایی",
  naval: "دریایی",
  support: "پشتیبانی",
};

export const BRANCH_EN: Record<UnitBranch, string> = {
  infantry: "Infantry",
  armour: "Armour",
  artillery: "Artillery",
  air: "Air",
  naval: "Naval",
  support: "Support",
};

/**
 * Historical calibration: share of the population that can be mobilised.
 * Peacetime armies of 1936 were ~0.3–1.5% of the population; total war reached
 * 10–20% (USSR 1944 ~ 11%, Germany 1944 ~ 12%, UK ~ 10%).
 */
export const MOBILISATION = {
  peacetime: 0.008,
  limited: 0.02,
  general: 0.05,
  total: 0.11,
  absolute: 0.16,
  /** fraction of the pool that is fit for service */
  fitness: 0.72,
  /** women in support roles add this to the pool in modern scenarios */
  femaleSupport: 0.18,
};

export const RANKS: { id: string; nameFa: string; name: string }[] = [
  { id: "private", name: "Private", nameFa: "سرباز" },
  { id: "corporal", name: "Corporal", nameFa: "سرجوخه" },
  { id: "sergeant", name: "Sergeant", nameFa: "گروهبان" },
  { id: "lieutenant", name: "Lieutenant", nameFa: "ستوان" },
  { id: "captain", name: "Captain", nameFa: "سروان" },
  { id: "major", name: "Major", nameFa: "سرگرد" },
  { id: "colonel", name: "Colonel", nameFa: "سرهنگ" },
  { id: "general", name: "General", nameFa: "سرلشکر" },
  { id: "fieldMarshal", name: "Field marshal", nameFa: "ارتشبد" },
];
