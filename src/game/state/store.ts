"use client";

import { create } from "zustand";
import type { MapMode, Panel, Selection, WorldState, CountryState, ProvinceState } from "./types";
import type { Lang } from "../i18n/dict";

export interface UIState {
  screen: "menu" | "newgame" | "game";
  panel: Panel;
  mapMode: MapMode;
  selection: Selection;
  selectedUnit: string | null;
  hoveredProvince: number | null;
  lang: Lang;
  dir: "rtl" | "ltr";
  showLog: boolean;
  showLeftRail: boolean;
  isLoading: boolean;
  loadingText: string;
  toast: { id: number; text: string; kind: "info" | "warn" | "good" } | null;
  modal: "none" | "save" | "load" | "help" | "settings" | "peace" | "war" | "countryPicker";
  tutorialStep: number;
  /** world reference, kept outside zustand state for performance */
  setScreen: (s: UIState["screen"]) => void;
  setPanel: (p: Panel) => void;
  setMapMode: (m: MapMode) => void;
  select: (s: Partial<Selection>) => void;
  selectUnit: (id: string | null) => void;
  hover: (id: number | null) => void;
  setLang: (l: Lang) => void;
  showToast: (text: string, kind?: "info" | "warn" | "good") => void;
  setModal: (m: UIState["modal"]) => void;
  setTutorial: (n: number) => void;
  setLoading: (v: boolean, text?: string) => void;
  toggleLog: () => void;
}

export const useUI = create<UIState>((set) => ({
  screen: "menu",
  panel: "none",
  mapMode: "political",
  selection: { province: null, country: null, unit: null },
  selectedUnit: null,
  hoveredProvince: null,
  lang: "fa",
  dir: "rtl",
  showLog: true,
  showLeftRail: true,
  isLoading: false,
  loadingText: "",
  toast: null,
  modal: "none",
  tutorialStep: 0,
  setScreen: (screen) => set({ screen }),
  setPanel: (panel) => set({ panel: panel === "none" ? "none" : panel }),
  setMapMode: (mapMode) => set({ mapMode }),
  select: (s) => set((st) => ({ selection: { ...st.selection, ...s } })),
  selectUnit: (id) => set({ selectedUnit: id }),
  hover: (id) => set({ hoveredProvince: id }),
  setLang: (lang) => set({ lang, dir: lang === "fa" ? "rtl" : "ltr" }),
  showToast: (text, kind = "info") => {
    const id = Date.now();
    set({ toast: { id, text, kind } });
    setTimeout(() => {
      set((st) => (st.toast?.id === id ? { toast: null } : {}));
    }, 3200);
  },
  setModal: (modal) => set({ modal }),
  setTutorial: (tutorialStep) => set({ tutorialStep }),
  setLoading: (isLoading, loadingText = "") => set({ isLoading, loadingText }),
  toggleLog: () => set((s) => ({ showLog: !s.showLog })),
}));

/** The live world lives here so React does not re-render on every tick. */
export const worldRef: { current: WorldState | null } = { current: null };

export function getPlayer(): CountryState | null {
  const w = worldRef.current;
  if (!w) return null;
  return w.countries[w.player] ?? null;
}

export function getProvince(id: number | null): ProvinceState | null {
  const w = worldRef.current;
  if (!w || id == null) return null;
  return w.provinces[id] ?? w.provinces.find((p) => p.id === id) ?? null;
}
