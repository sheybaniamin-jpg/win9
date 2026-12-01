/** Government types, ideologies, laws — with real historical calibration. */

export type GovernmentId =
  | "democratic"
  | "republic"
  | "constitutionalMonarchy"
  | "absoluteMonarchy"
  | "oneParty"
  | "authoritarian"
  | "theocracy"
  | "militaryJunta"
  | "communist"
  | "federal";

export interface Government {
  id: GovernmentId;
  name: string;
  nameFa: string;
  /** how much the ruler may act without consent */
  authority: number;
  /** how much the population demands welfare */
  welfareDemand: number;
  /** tax efficiency multiplier */
  taxEfficiency: number;
  /** research speed multiplier */
  research: number;
  /** unrest baseline */
  unrest: number;
  /** war support multiplier */
  warSupport: number;
  descFa: string;
}

export const GOVERNMENTS: Government[] = [
  { id: "democratic", name: "Liberal democracy", nameFa: "دموکراسی لیبرال", authority: 0.45, welfareDemand: 0.8, taxEfficiency: 0.85, research: 1.1, unrest: 0.02, warSupport: 0.7, descFa: "انتخابات آزاد، مطبوعات آزاد؛ تصمیم‌گیری کندتر اما مشروعیت بالاتر." },
  { id: "federal", name: "Federal republic", nameFa: "جمهوری فدرال", authority: 0.5, welfareDemand: 0.75, taxEfficiency: 0.8, research: 1.08, unrest: 0.03, warSupport: 0.72, descFa: "تقسیم قدرت میان مرکز و ایالت‌ها." },
  { id: "republic", name: "Republic", nameFa: "جمهوری", authority: 0.55, welfareDemand: 0.65, taxEfficiency: 0.78, research: 1.0, unrest: 0.04, warSupport: 0.75, descFa: "حکومت غیرسلطنتی با قانون اساسی." },
  { id: "constitutionalMonarchy", name: "Constitutional monarchy", nameFa: "پادشاهی مشروطه", authority: 0.5, welfareDemand: 0.7, taxEfficiency: 0.8, research: 1.02, unrest: 0.03, warSupport: 0.72, descFa: "پادشاه سلطنت می‌کند، پارلمان حکومت." },
  { id: "absoluteMonarchy", name: "Absolute monarchy", nameFa: "پادشاهی مطلقه", authority: 0.85, welfareDemand: 0.35, taxEfficiency: 0.65, research: 0.8, unrest: 0.08, warSupport: 0.85, descFa: "همهٔ قدرت در دست پادشاه." },
  { id: "oneParty", name: "One-party state", nameFa: "حکومت تک‌حزبی", authority: 0.9, welfareDemand: 0.45, taxEfficiency: 0.82, research: 0.95, unrest: 0.1, warSupport: 0.88, descFa: "یک حزب، تمام نهادها را کنترل می‌کند." },
  { id: "communist", name: "Socialist state", nameFa: "کشور سوسیالیستی", authority: 0.95, welfareDemand: 0.3, taxEfficiency: 0.85, research: 0.9, unrest: 0.1, warSupport: 0.9, descFa: "اقتصاد برنامه‌ریزی‌شده، مالکیت دولتی صنایع." },
  { id: "authoritarian", name: "Authoritarian regime", nameFa: "رژیم اقتدارگرا", authority: 0.88, welfareDemand: 0.35, taxEfficiency: 0.72, research: 0.85, unrest: 0.11, warSupport: 0.85, descFa: "نظامیان و دستگاه امنیتی پشتوانهٔ حکومت‌اند." },
  { id: "theocracy", name: "Theocracy", nameFa: "حکومت دینی", authority: 0.85, welfareDemand: 0.45, taxEfficiency: 0.68, research: 0.88, unrest: 0.09, warSupport: 0.9, descFa: "قدرت از دین مشروعیت می‌گیرد." },
  { id: "militaryJunta", name: "Military junta", nameFa: "شورای نظامیان", authority: 0.92, welfareDemand: 0.3, taxEfficiency: 0.62, research: 0.78, unrest: 0.14, warSupport: 0.95, descFa: "ارتش مستقیماً حکومت می‌کند." },
];

export const GOVERNMENT_BY_ID: Record<GovernmentId, Government> = Object.fromEntries(
  GOVERNMENTS.map((g) => [g.id, g]),
) as Record<GovernmentId, Government>;

export type IdeologyId =
  | "liberal"
  | "conservative"
  | "socialDemocrat"
  | "socialist"
  | "communist"
  | "nationalist"
  | "fascist"
  | "religious"
  | "technocrat"
  | "monarchist";

export interface Ideology {
  id: IdeologyId;
  name: string;
  nameFa: string;
  /** government types this ideology prefers */
  prefers: GovernmentId[];
  /** economic policy: -1 planned ⇢ +1 free market */
  economicAxis: number;
  /** social: -1 traditional ⇢ +1 progressive */
  socialAxis: number;
  support: number; // base support 0..1
  color: string;
}

export const IDEOLOGIES: Ideology[] = [
  { id: "liberal", name: "Liberal", nameFa: "لیبرال", prefers: ["democratic", "federal", "republic"], economicAxis: 0.4, socialAxis: 0.8, support: 0.2, color: "#4f8fd0" },
  { id: "conservative", name: "Conservative", nameFa: "محافظه‌کار", prefers: ["democratic", "constitutionalMonarchy", "republic"], economicAxis: 0.55, socialAxis: -0.4, support: 0.22, color: "#5b7fa8" },
  { id: "socialDemocrat", name: "Social democrat", nameFa: "سوسیال‌دموکرات", prefers: ["democratic", "republic", "federal"], economicAxis: -0.25, socialAxis: 0.65, support: 0.18, color: "#d06a6a" },
  { id: "socialist", name: "Socialist", nameFa: "سوسیالیست", prefers: ["republic", "oneParty", "communist"], economicAxis: -0.7, socialAxis: 0.4, support: 0.12, color: "#c94f4f" },
  { id: "communist", name: "Communist", nameFa: "کمونیست", prefers: ["communist", "oneParty"], economicAxis: -0.95, socialAxis: 0.3, support: 0.1, color: "#a8332f" },
  { id: "nationalist", name: "Nationalist", nameFa: "ملی‌گرا", prefers: ["authoritarian", "oneParty", "republic"], economicAxis: 0.1, socialAxis: -0.25, support: 0.12, color: "#b08a3f" },
  { id: "fascist", name: "Fascist", nameFa: "فاشیست", prefers: ["oneParty", "authoritarian", "militaryJunta"], economicAxis: -0.1, socialAxis: -0.85, support: 0.04, color: "#6d4a2f" },
  { id: "religious", name: "Religious", nameFa: "دینی", prefers: ["theocracy", "absoluteMonarchy", "authoritarian"], economicAxis: -0.1, socialAxis: -0.7, support: 0.09, color: "#7f9a4a" },
  { id: "technocrat", name: "Technocrat", nameFa: "تکنوکرات", prefers: ["republic", "authoritarian", "oneParty"], economicAxis: 0.35, socialAxis: 0.5, support: 0.06, color: "#5fa89a" },
  { id: "monarchist", name: "Monarchist", nameFa: "سلطنت‌طلب", prefers: ["absoluteMonarchy", "constitutionalMonarchy"], economicAxis: 0.5, socialAxis: -0.5, support: 0.07, color: "#9a7fb0" },
];

export const IDEOLOGY_BY_ID: Record<IdeologyId, Ideology> = Object.fromEntries(
  IDEOLOGIES.map((i) => [i.id, i]),
) as Record<IdeologyId, Ideology>;

export type LawCategory = "economy" | "social" | "military" | "labour";
export interface Law {
  id: string;
  name: string;
  nameFa: string;
  category: LawCategory;
  /** where on the policy slider (0..1) this law sits */
  position: number;
  effectsFa: string;
  effects: {
    taxEfficiency?: number;
    welfareDemand?: number;
    growth?: number;
    unrest?: number;
    literacy?: number;
    health?: number;
    mobilisation?: number;
    research?: number;
    trade?: number;
  };
  costPerCapita: number;
}

export const LAWS: Law[] = [
  { id: "laissez_faire", name: "Laissez-faire", nameFa: "اقتصاد آزاد", category: "economy", position: 1, effectsFa: "رشد بالاتر، نابرابری و ناآرامی بیشتر", effects: { growth: 0.16, unrest: 0.03, taxEfficiency: -0.05 }, costPerCapita: 0 },
  { id: "mixed", name: "Mixed economy", nameFa: "اقتصاد مختلط", category: "economy", position: 0.5, effectsFa: "تعادل رشد و عدالت", effects: { growth: 0.06, taxEfficiency: 0.03 }, costPerCapita: 8 },
  { id: "social_market", name: "Social market", nameFa: "بازار اجتماعی", category: "economy", position: 0.3, effectsFa: "خدمات عمومی گسترده، رشد متوسط", effects: { growth: 0.02, unrest: -0.05, health: 0.1, literacy: 0.05 }, costPerCapita: 55 },
  { id: "planned", name: "Planned economy", nameFa: "اقتصاد برنامه‌ریزی‌شده", category: "economy", position: 0, effectsFa: "صنعت سریع، بهره‌وری و مصرف پایین‌تر", effects: { growth: 0.1, trade: -0.25, unrest: -0.02 }, costPerCapita: 20 },
  { id: "universal_health", name: "Universal healthcare", nameFa: "بهداشت همگانی", category: "social", position: 0, effectsFa: "امید به زندگی و کیفیت زندگی بالا", effects: { health: 0.28, unrest: -0.04 }, costPerCapita: 120 },
  { id: "private_health", name: "Private healthcare", nameFa: "بهداشت خصوصی", category: "social", position: 0.8, effectsFa: "هزینهٔ دولتی کم، کیفیت نابرابر", effects: { health: 0.06 }, costPerCapita: 15 },
  { id: "free_education", name: "Free education", nameFa: "آموزش رایگان", category: "social", position: 0, effectsFa: "سواد و پژوهش بالاتر", effects: { literacy: 0.22, research: 0.06 }, costPerCapita: 95 },
  { id: "elite_education", name: "Elite education", nameFa: "آموزش نخبگان", category: "social", position: 0.85, effectsFa: "سواد عمومی پایین، پژوهش متمرکز", effects: { literacy: 0.03, research: 0.09, unrest: 0.02 }, costPerCapita: 25 },
  { id: "conscription", name: "Conscription", nameFa: "خدمت اجباری", category: "military", position: 0, effectsFa: "بسیج سریع‌تر، نارضایتی جوانان", effects: { mobilisation: 0.35, unrest: 0.03 }, costPerCapita: 40 },
  { id: "volunteer_army", name: "Volunteer army", nameFa: "ارتش داوطلب", category: "military", position: 0.9, effectsFa: "نیروی حرفه‌ای، بسیج کندتر", effects: { mobilisation: -0.2 }, costPerCapita: 70 },
  { id: "free_unions", name: "Free trade unions", nameFa: "اتحادیه‌های آزاد", category: "labour", position: 0.1, effectsFa: "دستمزد بالاتر، ناآرامی کمتر، سرمایه‌گذاری کمتر", effects: { unrest: -0.05, growth: -0.02 }, costPerCapita: 30 },
  { id: "no_unions", name: "Banned unions", nameFa: "ممنوعیت اتحادیه", category: "labour", position: 0.95, effectsFa: "هزینهٔ کار پایین، خطر اعتصاب", effects: { growth: 0.05, unrest: 0.04 }, costPerCapita: 0 },
];

export const LAWS_BY_CATEGORY = LAWS.reduce<Record<string, Law[]>>((m, l) => {
  (m[l.category] ??= []).push(l);
  return m;
}, {});
