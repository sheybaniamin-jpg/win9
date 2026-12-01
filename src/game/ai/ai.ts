/**
 * Country AI: builds, recruits, researches and occasionally goes to war —
 * but only when the actual balance of power favours it, so the world does not
 * dissolve into a senseless world war on the first month.
 */

import { BUILDING_BY_ID } from "../data/buildings";
import { UNIT_BY_ID, UNIT_TYPES } from "../data/military";
import { TECH_BY_ID } from "../data/techs";
import { availableTechs, startResearch } from "../simulation/research";
import { canRaise, orderMove, raiseUnit } from "../simulation/military";
import { declareWar, getRelation, makePeace, warBetween } from "../simulation/diplomacy";
import type { CountryState, ProvinceState, WorldState } from "../state/types";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function runAI(
  world: WorldState,
  c: CountryState,
  provinces: Map<number, ProvinceState>,
  neighbours: string[] = [],
  findRoute?: (from: number, to: number) => number[] | null,
) {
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

  /* ---------------------------------------------------------------- ongoing wars */
  // Armies must actually march, otherwise a declared war never moves its war
  // score and never ends. This runs every month regardless of the war roll.
  for (const w of Object.values(world.diplomacy.wars)) {
    const sideA = w.attacker === c.iso3 || w.alliesA.includes(c.iso3);
    const sideB = w.defender === c.iso3 || w.alliesD.includes(c.iso3);
    if (!sideA && !sideB) continue;
    commandMilitary(world, c, provinces, w, findRoute);

    // wars must end: a decisive score or a burnt-out army buys a peace deal
    const days = world.day - w.startDay;
    const margin = sideA ? w.warScore : -w.warScore;
    const exhausted = c.politics.warExhaustion > 0.45 || days > 720;
    if (days > 90 && (Math.abs(margin) > 45 || exhausted) && sideA) {
      makePeace(world, w.id, Math.abs(margin) > 20);
      continue;
    }
    // the loser sues for peace once the front has collapsed, and any war
    // that has dragged on for two years ends with a status quo
    if (days > 120 && margin < -40 && !sideA) {
      makePeace(world, w.id, false);
    } else if (days > 540 && (world.day + c.iso3.charCodeAt(0)) % 3 === 0) {
      makePeace(world, w.id, Math.abs(margin) > 25);
    }
  }

  /* ---------------------------------------------------------------- foreign policy */
  // NOTE: this check used to be `return`, which also skipped the rest of the
  // AI on most months — it now only skips the war decision.
  if (Math.random() > 0.06 * aggression * skill) return;
  // nobody starts a war while their own house is on fire
  if (c.politics.stability < 45 || c.politics.unrest > 0.45) return;
  if (c.politics.warExhaustion > 0.5) return;

  // NOTE: `neighbours` comes from the engine's province adjacency graph. An
  // older version derived it from the owner field of the country's own
  // provinces — which filtered every entry out and left the list empty, so no
  // AI could ever find a target.
  for (const n of neighbours) {
    const other = world.countries[n];
    if (!other) continue;
    if (other.iso3 === c.iso3) continue;
    if (warBetween(world, c.iso3, n)) continue;
    const rel = getRelation(world.diplomacy, c.iso3, n);
    // a real rivalry, not merely "cold": the AI does not invade everyone it
    // dislikes, it waits for a genuine grudge
    if (rel.value > -55) continue;
    if (world.diplomacy.alliances.some(([a, b]) => (a === c.iso3 && b === n) || (a === n && b === c.iso3))) continue;

    // strength comparison
    const myPower = power(c);
    const theirPower = power(other);
    const myAllies = world.diplomacy.alliances.filter(([a]) => a === c.iso3).length;
    const theirAllies = world.diplomacy.alliances.filter(([a]) => a === n).length;
    const odds = (myPower * (1 + myAllies * 0.25)) / Math.max(theirPower * (1 + theirAllies * 0.25), 1);
    // odds need not be overwhelming to a determined leadership: a 1.1x
    // advantage is already a war plan, a cautious one wants ~1.5x
    const threshold = personality === "aggressive" ? 1.1 : personality === "opportunist" ? 1.3 : 1.45;
    if (odds > threshold && Math.random() < 0.1) {
      const war = declareWar(world, c.iso3, n);
      commandMilitary(world, c, provinces, war, findRoute);
      return;
    }
  }
}

/**
 * Give the AI's divisions something to do: attackers push toward the enemy
 * capital, defenders stack on the provinces closest to enemy ground. Without
 * this a declared war just sits there with both armies at home and the war
 * score never moves.
 */
export function commandMilitary(
  world: WorldState,
  c: CountryState,
  provinces: Map<number, ProvinceState>,
  war: { attacker: string; defender: string; alliesA: string[]; alliesD: string[] },
  findRoute?: (from: number, to: number) => number[] | null,
) {
  if (!findRoute) return;
  const attacking = war.attacker === c.iso3 || war.alliesA.includes(c.iso3);
  const enemy = attacking
    ? war.defender === c.iso3
      ? war.attacker
      : war.defender
    : war.attacker === c.iso3
      ? war.defender
      : war.attacker;
  const foe = world.countries[enemy];
  if (!foe || !foe.provinces.length) return;

  const units = Object.values(c.military.units).filter((u) => !u.path.length && u.type !== "air" && u.type !== "naval");
  if (!units.length) return;

  if (attacking) {
    // the capital first, then the rest of the enemy's provinces
    const ordered = [foe.capital, ...foe.provinces].filter((id): id is number => id !== undefined);
    units.slice(0, 8).forEach((u, i) => {
      const target = ordered[i % ordered.length];
      const route = findRoute(u.province, target);
      if (route && route.length) orderMove(u, route);
    });
    return;
  }

  // defender: hold the provinces closest to enemy territory
  const enemyProvs = foe.provinces.map((id) => provinces.get(id)).filter((p): p is ProvinceState => !!p);
  if (!enemyProvs.length) return;
  const own = c.provinces.map((id) => provinces.get(id)).filter((p): p is ProvinceState => !!p);
  const scored = own
    .map((p) => {
      let best = Infinity;
      for (const e of enemyProvs) {
        const d = Math.hypot((p.lon - e.lon) * 0.85, p.lat - e.lat);
        if (d < best) best = d;
      }
      return { id: p.id, d: best };
    })
    .sort((a, b) => a.d - b.d)
    .slice(0, 8)
    .map((x) => x.id);
  if (!scored.length) return;
  units.slice(0, 10).forEach((u, i) => {
    if (scored.includes(u.province)) return; // already holding the line
    const route = findRoute(u.province, scored[i % scored.length]);
    if (route && route.length) orderMove(u, route);
  });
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
