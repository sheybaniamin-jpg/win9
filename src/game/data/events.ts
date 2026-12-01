/** Data-driven world events. Each has a trigger, weighted options and effects. */

export type EventCategory =
  | "economy"
  | "politics"
  | "war"
  | "diplomacy"
  | "disaster"
  | "science"
  | "society";

export interface EventEffect {
  money?: number;
  stability?: number;
  legitimacy?: number;
  gdpPct?: number;
  inflation?: number;
  unrest?: number;
  literacy?: number;
  health?: number;
  research?: number;
  relations?: number;
  manpower?: number;
  equipment?: number;
  goodsPrice?: { good: string; pct: number };
  mobilisation?: number;
}

export interface EventOption {
  id: string;
  labelFa: string;
  descFa: string;
  cost?: number;
  effects: EventEffect;
}

export interface GameEvent {
  id: string;
  titleFa: string;
  bodyFa: string;
  category: EventCategory;
  /** 0..1 probability weight per year when conditions match */
  weight: number;
  conditions?: {
    minPop?: number;
    maxStability?: number;
    minStability?: number;
    atWar?: boolean;
    minUnrest?: number;
    minYear?: number;
    maxYear?: number;
    government?: string[];
    minGdpPc?: number;
  };
  options: EventOption[];
}

const E = (e: GameEvent): GameEvent => e;

export const EVENTS: GameEvent[] = [
  E({
    id: "harvest_failure", titleFa: "برداشت محصول شکست خورد", bodyFa: "خشکسالی گسترده محصول سال را نابود کرده است. قیمت مواد غذایی به‌سرعت بالا می‌رود.",
    category: "disaster", weight: 0.08,
    options: [
      { id: "import", labelFa: "واردات اضطراری غذا", descFa: "خزانه را خالی می‌کند اما گرسنگی را مهار می‌کند.", cost: 260_000_000, effects: { inflation: -0.01, stability: 1 } },
      { id: "ration", labelFa: "جیره‌بندی", descFa: "کمبود را مدیریت می‌کند، اما نارضایتی می‌آورد.", effects: { unrest: 0.05, stability: -1 } },
      { id: "nothing", labelFa: "کاری نکن", descFa: "قحطی و مرگ‌ومیر.", effects: { stability: -6, unrest: 0.12, gdpPct: -0.02 } },
    ],
  }),
  E({
    id: "oil_shock", titleFa: "شوک نفتی", bodyFa: "کاهش عرضهٔ جهانی نفت قیمت انرژی را جهش داده است.",
    category: "economy", weight: 0.06,
    options: [
      { id: "subsidise", labelFa: "یارانهٔ سوخت", descFa: "بودجه را می‌بلعد، اقتصاد را آرام می‌کند.", cost: 180_000_000, effects: { inflation: -0.02, stability: 1 } },
      { id: "accept", labelFa: "پذیرش قیمت بازار", descFa: "تورم و نارضایتی.", effects: { inflation: 0.03, unrest: 0.04 } },
    ],
  }),
  E({
    id: "strike_wave", titleFa: "موج اعتصاب", bodyFa: "کارگران صنایع بزرگ دست از کار کشیده‌اند.",
    category: "society", weight: 0.09, conditions: { minUnrest: 0.25 },
    options: [
      { id: "negotiate", labelFa: "مذاکره و افزایش دستمزد", descFa: "گران اما آرام‌بخش.", cost: 120_000_000, effects: { unrest: -0.1, stability: 2 } },
      { id: "crush", labelFa: "سرکوب اعتصاب", descFa: "تولید برمی‌گردد، خشم می‌ماند.", effects: { unrest: 0.03, gdpPct: -0.01, legitimacy: -3 } },
      { id: "concede", labelFa: "پذیرش کامل خواسته‌ها", descFa: "هزینهٔ سنگین مالی.", cost: 300_000_000, effects: { unrest: -0.15, inflation: 0.01 } },
    ],
  }),
  E({
    id: "tech_breakthrough", titleFa: "جهش علمی", bodyFa: "گروهی از پژوهشگران به نتیجه‌ای مهم رسیده‌اند.",
    category: "science", weight: 0.07,
    options: [
      { id: "fund", labelFa: "سرمایه‌گذاری دولتی", descFa: "شتاب پژوهش.", cost: 90_000_000, effects: { research: 0.15 } },
      { id: "patent", labelFa: "فروش حق امتیاز", descFa: "درآمد فوری.", effects: { money: 150_000_000 } },
    ],
  }),
  E({
    id: "border_incident", titleFa: "حادثهٔ مرزی", bodyFa: "درگیری مرزی با همسایه، افکار عمومی را تحریک کرده است.",
    category: "diplomacy", weight: 0.1,
    options: [
      { id: "apologise", labelFa: "عذرخواهی و آرام‌سازی", descFa: "روابط بهتر، غرور ملی کمتر.", effects: { relations: 8, stability: -1 } },
      { id: "demand", labelFa: "اعتراض رسمی", descFa: "روابط بدتر.", effects: { relations: -10, stability: 1 } },
      { id: "mobilise", labelFa: "بسیج مرزی", descFa: "خطر جنگ.", effects: { relations: -25, manpower: 50_000, stability: 2 } },
    ],
  }),
  E({
    id: "corruption_scandal", titleFa: "رسوایی فساد", bodyFa: "اسنادی از اختلاس در سطح بالا منتشر شده است.",
    category: "politics", weight: 0.08,
    options: [
      { id: "investigate", labelFa: "تحقیق مستقل", descFa: "مشروعیت بازمی‌گردد.", effects: { legitimacy: 3, stability: -1 } },
      { id: "cover", labelFa: "پنهان‌کاری", descFa: "خطر افشای بیشتر.", effects: { legitimacy: -5, unrest: 0.04 } },
    ],
  }),
  E({
    id: "epidemic", titleFa: "همه‌گیری بیماری", bodyFa: "بیماری واگیر در چند استان گزارش شده است.",
    category: "disaster", weight: 0.05,
    options: [
      { id: "quarantine", labelFa: "قرنطینه", descFa: "اقتصاد کند می‌شود، جان‌ها نجات می‌یابد.", effects: { gdpPct: -0.02, health: 0.05 } },
      { id: "laissez", labelFa: "بی‌توجهی", descFa: "مرگ‌ومیر بالا.", effects: { health: -0.08, stability: -4, unrest: 0.05 } },
    ],
  }),
  E({
    id: "refugee_crisis", titleFa: "بحران پناهندگان", bodyFa: "جنگ همسایه موج پناهنده را به مرزهای ما آورده است.",
    category: "diplomacy", weight: 0.06,
    options: [
      { id: "accept", labelFa: "پذیرش پناهندگان", descFa: "نیروی کار بیشتر، فشار اجتماعی.", effects: { manpower: 30_000, unrest: 0.05 } },
      { id: "close", labelFa: "بستن مرز", descFa: "انتقاد بین‌المللی.", effects: { relations: -8, unrest: 0.02 } },
    ],
  }),
  E({
    id: "boom", titleFa: "رونق اقتصادی", bodyFa: "سرمایه‌گذاری خارجی و تقاضای جهانی، رشد را بالا برده است.",
    category: "economy", weight: 0.07,
    options: [
      { id: "save", labelFa: "پس‌انداز در صندوق ذخیره", descFa: "برای روز مبادا.", effects: { money: 200_000_000 } },
      { id: "spend", labelFa: "سرمایه‌گذاری در زیرساخت", descFa: "رشد پایدار.", effects: { gdpPct: 0.03, stability: 1 } },
    ],
  }),
  E({
    id: "coup_plot", titleFa: "توطئهٔ کودتا", bodyFa: "اطلاعاتی از توطئه در میان افسران ارشد به دست آمده است.",
    category: "politics", weight: 0.05, conditions: { maxStability: 40 },
    options: [
      { id: "purge", labelFa: "تصفیهٔ ارتش", descFa: "وفاداری می‌خرد، کارآمدی می‌بازد.", effects: { stability: 5, manpower: -20_000, legitimacy: -2 } },
      { id: "ignore", labelFa: "نادیده گرفتن", descFa: "خطر واقعی کودتا.", effects: { stability: -8, legitimacy: -5 } },
    ],
  }),
  E({
    id: "trade_deal", titleFa: "پیشنهاد توافق تجاری", bodyFa: "یکی از شرکای تجاری خواستار کاهش تعرفه‌های دوجانبه است.",
    category: "diplomacy", weight: 0.09,
    options: [
      { id: "accept", labelFa: "امضا", descFa: "تجارت بیشتر، فشار بر صنعت داخلی.", effects: { relations: 10, gdpPct: 0.01 } },
      { id: "reject", labelFa: "رد", descFa: "حمایت از تولید داخلی.", effects: { relations: -5, stability: 1 } },
    ],
  }),
  E({
    id: "infrastructure_collapse", titleFa: "فرسودگی زیرساخت", bodyFa: "پل و راه‌آهن فرسوده حادثه آفریده است.",
    category: "economy", weight: 0.06,
    options: [
      { id: "repair", labelFa: "بازسازی فوری", descFa: "هزینهٔ سنگین.", cost: 140_000_000, effects: { stability: 1 } },
      { id: "delay", labelFa: "به تأخیر انداختن", descFa: "خطر حادثهٔ بعدی.", effects: { gdpPct: -0.01, unrest: 0.03 } },
    ],
  }),
  E({
    id: "currency_attack", titleFa: "حملهٔ سوداگران به پول ملی", bodyFa: "فشار فروش، نرخ ارز را به‌شدت پایین آورده است.",
    category: "economy", weight: 0.07,
    options: [
      { id: "defend", labelFa: "دفاع با ذخایر ارزی", descFa: "نرخ را نگه می‌دارد، ذخایر را می‌سوزاند.", cost: 250_000_000, effects: { inflation: -0.02 } },
      { id: "float", labelFa: "شناور کردن نرخ", descFa: "صادرات رقابتی، تورم وارداتی.", effects: { inflation: 0.04, gdpPct: 0.01 } },
      { id: "control", labelFa: "کنترل ارزی", descFa: "بازار سیاه شکل می‌گیرد.", effects: { inflation: 0.01, unrest: 0.05 } },
    ],
  }),
  E({
    id: "independence_movement", titleFa: "جنبش جدایی‌خواهی", bodyFa: "در استانی با فرهنگ متفاوت، خواست استقلال بلند شده است.",
    category: "politics", weight: 0.06, conditions: { minUnrest: 0.3 },
    options: [
      { id: "autonomy", labelFa: "خودمختاری محدود", descFa: "آرامش با امتیاز.", effects: { unrest: -0.08, legitimacy: -2 } },
      { id: "martial", labelFa: "حکومت نظامی", descFa: "سرکوب و انزوا.", effects: { unrest: 0.05, stability: -3, relations: -6 } },
    ],
  }),
  E({
    id: "sports_victory", titleFa: "پیروزی ورزشی", bodyFa: "تیم ملی قهرمانی آورده و کشور جشن گرفته است.",
    category: "society", weight: 0.05,
    options: [{ id: "celebrate", labelFa: "جشن ملی", descFa: "روحیه بالا.", effects: { stability: 3, unrest: -0.03 } }],
  }),
  E({
    id: "defection", titleFa: "فرار مغزها", bodyFa: "شماری از متخصصان در حال مهاجرت هستند.",
    category: "society", weight: 0.07, conditions: { maxStability: 45 },
    options: [
      { id: "retain", labelFa: "بستهٔ ماندگاری متخصصان", cost: 100_000_000, descFa: "هزینه دارد، سرمایهٔ انسانی می‌ماند.", effects: { research: 0.05, stability: 1 } },
      { id: "allow", labelFa: "رها کردن", descFa: "کاهش پژوهش.", effects: { research: -0.08 } },
    ],
  }),
];

export const EVENT_BY_ID: Record<string, GameEvent> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

export const EVENT_CATEGORY_FA: Record<EventCategory, string> = {
  economy: "اقتصاد",
  politics: "سیاست",
  war: "جنگ",
  diplomacy: "دیپلماسی",
  disaster: "بلای طبیعی",
  science: "علم",
  society: "جامعه",
};

export const EVENT_CATEGORY_EN: Record<EventCategory, string> = {
  economy: "Economy",
  politics: "Politics",
  war: "War",
  diplomacy: "Diplomacy",
  disaster: "Disaster",
  science: "Science",
  society: "Society",
};
