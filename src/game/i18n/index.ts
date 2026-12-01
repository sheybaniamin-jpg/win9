"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DICT, type Key, type Lang } from "./dict";

interface I18nState {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggle: () => void;
}

export const useI18n = create<I18nState>()(
  persist(
    (set, get) => ({
      lang: "fa",
      setLang: (lang) => set({ lang }),
      toggle: () => set({ lang: get().lang === "fa" ? "en" : "fa" }),
    }),
    { name: "kingdoms.lang" },
  ),
);

/** Translate a key; falls back to English, then to the key itself. */
export function t(key: Key, lang: Lang = "fa"): string {
  const table = DICT[lang] as Record<string, string>;
  const fallback = DICT.en as Record<string, string>;
  return table[key] ?? fallback[key] ?? String(key);
}

export function useT() {
  const lang = useI18n((s) => s.lang);
  return {
    lang,
    t: (key: Key) => t(key, lang),
    dir: lang === "fa" ? ("rtl" as const) : ("ltr" as const),
  };
}

/* -------------------------------------------------------------- formatting */

const faDigits = "۰۱۲۳۴۵۶۷۸۹";

export function num(value: number, lang: Lang, digits = 0): string {
  const v = Number.isFinite(value) ? value : 0;
  const s = new Intl.NumberFormat(lang === "fa" ? "fa-IR" : "en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(v);
  return s;
}

/** Persian numerals for canvas text (Intl output already uses them). */
export function toFaDigits(s: string): string {
  return s.replace(/[0-9]/g, (d) => faDigits[Number(d)]);
}

export function money(value: number, lang: Lang, symbol = "$"): string {
  const abs = Math.abs(value);
  const short =
    abs >= 1e12 ? [value / 1e12, "T"] : abs >= 1e9 ? [value / 1e9, "B"] : abs >= 1e6 ? [value / 1e6, "M"] : [value, ""];
  const [v, suffix] = short as [number, string];
  return `${num(v, lang, abs >= 1e6 ? 1 : 0)}${suffix ? " " + suffix : ""} ${symbol}`;
}

export function pct(value: number, lang: Lang, digits = 1): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${num(value * 100, lang, digits)}${lang === "fa" ? "٪" : "%"}`;
}

export function dateLabel(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (lang === "fa") {
    // Gregorian → Jalali (civil algorithm)
    const gy = y, gm = m, gd = d;
    const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let jy = gy <= 1600 ? 0 : 979;
    let gy2 = gy <= 1600 ? gy - 621 : gy - 1600;
    const gm2 = gm > 2 ? gy2 - 1 : gy2;
    let days =
      365 * gy2 + Math.floor((gm2 + 3) / 4) + Math.floor((gm2 + 99) / 100) - Math.floor((gm2 + 399) / 400) -
      80 + gd + g_d_m[gm - 1];
    jy += 33 * Math.floor(days / 12053);
    days %= 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    jy += Math.floor((days - 1) / 365);
    if (days > 365) days = (days - 1) % 365;
    const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
    const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
    return `${num(jd, "fa")} ${months[jm - 1]} ${num(jy, "fa")}`;
  }
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d} ${months[m - 1]} ${y}`;
}
