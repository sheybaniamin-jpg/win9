/** Research: output, progress, and applying tech effects to country modifiers. */

import { TECH_BY_ID, TECHS, type Tech } from "../data/techs";
import { BUILDING_BY_ID } from "../data/buildings";
import { UNIT_TYPES } from "../data/military";
import type { CountryState } from "../state/types";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Daily research output from GDP, literacy, labs and ministers. */
export function researchOutput(c: CountryState): number {
  const labs = Object.values(c.industry)
    .flat()
    .filter((b) => b.building === "researchLab").length;
  const edu = c.politics.ministers.find((m) => m.portfolio === "education")?.competence ?? 0.4;
  const spend = (c.economy.spending.research * 52) / Math.max(c.economy.gdp, 1);
  const base =
    Math.pow(Math.max(c.economy.gdp, 1e6), 0.42) * 0.00035 +
    labs * 1.4 +
    c.social.literacy * 3;
  return Math.max(0.02, base * (0.5 + edu) * (0.4 + spend * 12) * c.modifiers.research);
}

export function startResearch(c: CountryState, techId: string): boolean {
  const tech = TECH_BY_ID[techId];
  if (!tech) return false;
  if (c.research.completed.includes(techId)) return false;
  if (tech.requires.some((r) => !c.research.completed.includes(r))) return false;
  c.research.current = techId;
  c.research.progress = 0;
  return true;
}

export function tickResearch(c: CountryState, days: number): string | null {
  c.research.output = researchOutput(c);
  if (!c.research.current) {
    // AI auto-picks something affordable
    if (!c.isPlayer) autoPickTech(c);
    return null;
  }
  const tech = TECH_BY_ID[c.research.current];
  if (!tech) {
    c.research.current = null;
    return null;
  }
  c.research.progress += c.research.output * days;
  if (c.research.progress >= tech.cost) {
    c.research.completed.push(tech.id);
    c.research.current = null;
    c.research.progress = 0;
    applyTech(c, tech);
    return tech.id;
  }
  return null;
}

export function applyTech(c: CountryState, tech: Tech) {
  const e = tech.effects;
  const m = c.modifiers;
  if (e.productivity) m.productivity += e.productivity;
  if (e.foodYield) m.foodYield += e.foodYield;
  if (e.powerOutput) m.powerOutput += e.powerOutput;
  if (e.tradeCapacity) m.tradeCapacity += e.tradeCapacity;
  if (e.combat) m.combat += e.combat;
  if (e.health) m.health += e.health;
  if (e.research) m.research += e.research;
  if (e.mobilisation) m.mobilisation += e.mobilisation;
  if (e.growth) m.growth += e.growth;
}

/** Recompute modifiers from scratch (used on load). */
export function rebuildModifiers(c: CountryState) {
  c.modifiers = {
    productivity: 1,
    foodYield: 1,
    powerOutput: 1,
    tradeCapacity: 1,
    combat: 1,
    health: 1,
    research: 1,
    mobilisation: 1,
    growth: 1,
  };
  for (const id of c.research.completed) {
    const tech = TECH_BY_ID[id];
    if (tech) applyTech(c, tech);
  }
}

export function autoPickTech(c: CountryState) {
  const available = TECHS.filter(
    (t) => !c.research.completed.includes(t.id) && t.requires.every((r) => c.research.completed.includes(r)),
  );
  if (!available.length) return;
  // prefer cheaper techs whose unlocks the country can use
  available.sort((a, b) => a.cost - b.cost);
  const pick = available[Math.floor(Math.random() * Math.min(3, available.length))];
  startResearch(c, pick.id);
}

export function availableTechs(c: CountryState) {
  return TECHS.filter(
    (t) => !c.research.completed.includes(t.id) && t.requires.every((r) => c.research.completed.includes(r)),
  );
}

/** Days remaining on the current project. */
export function daysRemaining(c: CountryState): number | null {
  if (!c.research.current) return null;
  const tech = TECH_BY_ID[c.research.current];
  if (!tech) return null;
  const out = researchOutput(c);
  return Math.max(0, Math.ceil((tech.cost - c.research.progress) / Math.max(out, 1e-6)));
}

/** Building ids unlocked by completed techs (plus the always-available ones). */
export function unlockedBuildings(c: CountryState): Set<string> {
  const locked = new Set<string>();
  for (const id of Object.keys(BUILDING_BY_ID)) {
    const def = BUILDING_BY_ID[id];
    if (def.tech && !c.research.completed.includes(def.tech)) locked.add(id);
  }
  const unlocked = new Set<string>();
  for (const id of Object.keys(BUILDING_BY_ID)) if (!locked.has(id)) unlocked.add(id);
  return unlocked;
}

export function unlockedUnits(c: CountryState): Set<string> {
  const out = new Set<string>();
  for (const u of UNIT_TYPES) {
    if (!u.tech || c.research.completed.includes(u.tech)) out.add(u.id);
  }
  return out;
}

export { clamp };
