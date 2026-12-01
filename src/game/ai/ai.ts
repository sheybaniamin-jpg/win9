/**
 * Country AI: builds, recruits, researches and occasionally goes to war —
 * but only when the actual balance of power favours it, so the world does not
 * dissolve into a senseless world war on the first month.
 */

import { BUILDING_BY_ID } from "../data/buildings";
import { UNIT_BY_ID, UNIT_TYPES } from "../data/military";
import { TECH_BY_ID } from "../data/techs";
import { availableTechs, startResearch } from "../simulation/research";
import { canRaise, raiseUnit } from "../simulation/military";
import { declareWar, getRelation, warBetween } from "../simulation/diplomacy";
import type { CountryState, ProvinceState, WorldState } from "../state/types";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function runAI(world: WorldState, c: CountryState, provinces: Map<number, ProvinceState>) {
  if (c.isPlayer) return;
  const skill = c.aiSkill;
  const personality = c.aiPersonality ?? "cautious";
  const aggression = personality === "aggressive" ? 1.6 : personality === "opportunist" ? 1.15 : personality === "isolationist" ? 0.4 : 1;

  /* ---------------------------------------------------------------- research */
  if (!c.research.current) {
    const avail = availableTechs(c);
    if (avail.length) {
      const pick = avail[Math.floor(Math.random() * Math.min(4, avail.length))];
      startResearch(c, pick.id);
    }
  }

  /* ---------------------------------------------------------------- construction */
  const treasury = c.economy.treasury;
  const budget = treasury * 0.12;
  if (budget > 300_000 && Math.random() < 0.55) {
    const own = c.provinces
      .map((id) => provinces.get(id))
      .filter((p): p is ProvinceState => !!p);
    // pick a province with a usable resource, else the biggest city
    const scored = own
      .map((p) => {
        const res = p.resources;
        const score =
          (res.iron ?? 0) + (res.coal ?? 0) + (res.oil ?? 0) + (res.gas ?? 0) + (res.fertile ?? 0) * 1.5 +
          (res.forest ?? 0) + (res.fish ?? 0) + p.pop / 1e7;
        return { p, score };
      })
      .sort((a, b) => b.score - a.score);
    if (scored.length) {
      const target = scored[Math.floor(Math.random() * Math.min(4, scored.length))].p;
      const candidates = chooseBuildingFor(c, target);
      if (candidates) {
        const def = BUILDING_BY_ID[candidates.id];
        if (def && def.cost <= budget) {
          c.construction.push({
            id: `c-${c.iso3}-${world.day}-${Math.random().toString(36).slice(2, 6)}`,
            building: candidates.id,
            province: target.id,
            progress: 0,
            daysLeft: def.buildDays,
            cost: def.cost,
          });
          c.economy.treasury -= def.cost * 0.2;
        }
      }
    }
  }

  /* ---------------------------------------------------------------- recruitment */
  const warLike = aggression > 1.2 || c.politics.warExhaustion > 0;
  if (warLike && Math.random() < 0.4) {
    const desired = UNIT_TYPES.filter((u) => !u.tech || c.research.completed.includes(u.tech));
    const type = desired[Math.floor(Math.random() * Math.min(5, desired.length))];
    if (type && canRaise(c, type).ok) {
      const home = c.provinces[Math.floor(Math.random() * Math.min(4, c.provinces.length))];
      if (home !== undefined) raiseUnit(c, type, home);
    }
  }

  /* ---------------------------------------------------------------- foreign policy */
  if (Math.random() > 0.06 * aggression * skill) return;
  const neighbours = c.provinces
    .map((id) => provinces.get(id))
    .filter((p): p is ProvinceState => !!p)
    .map((p) => p.owner)
    .filter((x, i, a) => x !== c.iso3 && a.indexOf(x) === i);

  for (const n of neighbours) {
    const other = world.countries[n];
    if (!other) continue;
    if (warBetween(world, c.iso3, n)) continue;
    const rel = getRelation(world.diplomacy, c.iso3, n);
    if (rel.value > -35) continue;
    if (world.diplomacy.alliances.some(([a, b]) => (a === c.iso3 && b === n) || (a === n && b === c.iso3))) continue;

    // strength comparison
    const myPower = power(c);
    const theirPower = power(other);
    const myAllies = world.diplomacy.alliances.filter(([a]) => a === c.iso3).length;
    const theirAllies = world.diplomacy.alliances.filter(([a]) => a === n).length;
    const odds = (myPower * (1 + myAllies * 0.25)) / Math.max(theirPower * (1 + theirAllies * 0.25), 1);
    const threshold = personality === "aggressive" ? 1.15 : 1.6;
    if (odds > threshold && c.politics.stability > 45 && Math.random() < 0.12) {
      declareWar(world, c.iso3, n);
      return;
    }
  }
}

function power(c: CountryState): number {
  let p = 0;
  for (const u of Object.values(c.military.units)) {
    const t = UNIT_BY_ID[u.type];
    if (!t) continue;
    p += (u.men / 1000) * (t.attack + t.defence) * u.organisation * u.morale;
  }
  return p + c.economy.gdp / 5e9;
}

function chooseBuildingFor(c: CountryState, p: ProvinceState) {
  const has = (id: string) => (c.industry[p.id] ?? []).some((b) => b.building === id) || c.construction.some((x) => x.building === id && x.province === p.id);
  const res = p.resources;
  // follow real chains: extract what exists, then process it
  if (res.oil && !has("oilWell")) return BUILDING_BY_ID["oilWell"];
  if (res.gas && !has("gasWell")) return BUILDING_BY_ID["gasWell"];
  if (res.coal && !has("coalMine")) return BUILDING_BY_ID["coalMine"];
  if (res.iron && !has("ironMine")) return BUILDING_BY_ID["ironMine"];
  if (res.forest && !has("forestry")) return BUILDING_BY_ID["forestry"];
  if (res.fertile && !has("farm")) return BUILDING_BY_ID["farm"];
  if (res.fish && !has("fishery")) return BUILDING_BY_ID["fishery"];
  if (res.iron && has("ironMine") && !has("steelMill")) return BUILDING_BY_ID["steelMill"];
  if (res.forest && has("forestry") && !has("sawmill")) return BUILDING_BY_ID["sawmill"];
  // then factories with a wide margin
  const defaults = ["cementPlant", "textileMill", "foodPlant", "chemicalPlant", "machineryPlant", "power"];
  const pick = defaults[Math.floor(Math.random() * defaults.length)];
  return BUILDING_BY_ID[pick];
}
