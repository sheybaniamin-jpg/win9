/**
 * Construction: how a building actually gets built.
 *
 * The AI queue existed from the start but nothing ever advanced it, so no
 * country ever finished a factory. This module is the single place that
 * turns money + time into finished levels, shared by the AI and the player.
 */

import { BUILDING_BY_ID, type Building } from "../data/buildings";
import type { CountryState, ProvinceState } from "../state/types";

export interface BuildCheck {
  ok: boolean;
  reasonFa?: string;
}

/** Can this building be placed here at all? (terrain, resources, tech, cash) */
export function canBuild(c: CountryState, buildingId: string, province: ProvinceState): BuildCheck {
  const def = BUILDING_BY_ID[buildingId];
  if (!def) return { ok: false, reasonFa: "ساختمان ناشناخته" };
  if (def.tech && !c.research.completed.includes(def.tech)) return { ok: false, reasonFa: "فناوری لازم را ندارید" };
  if (def.terrain?.length && !def.terrain.includes(province.terrain as never)) {
    return { ok: false, reasonFa: "زمین این استان مناسب نیست" };
  }
  if (def.resource && !(province.resources[def.resource] ?? 0)) {
    return { ok: false, reasonFa: "منبع لازم در این استان نیست" };
  }
  if (c.economy.treasury < def.cost * 0.2) return { ok: false, reasonFa: "پیش‌پرداخت کافی نیست" };
  if (c.construction.length >= 6) return { ok: false, reasonFa: "صف ساخت پر است" };
  return { ok: true };
}

/** Put a building in the queue. 20% is paid up front, the rest on completion. */
export function queueBuild(c: CountryState, buildingId: string, province: ProvinceState): BuildCheck {
  const check = canBuild(c, buildingId, province);
  if (!check.ok) return check;
  const def = BUILDING_BY_ID[buildingId];
  c.construction.push({
    id: `c-${c.iso3}-${province.id}-${buildingId}-${Date.now().toString(36)}`,
    building: buildingId,
    province: province.id,
    progress: 0,
    daysLeft: def.buildDays,
    cost: def.cost,
  });
  c.economy.treasury -= def.cost * 0.2;
  return { ok: true };
}

/**
 * Advance every order by `days`. Returns the buildings that finished so the
 * engine can log them.
 */
export function tickConstruction(c: CountryState, days: number): Building[] {
  const done: Building[] = [];
  if (!c.construction.length) return done;
  const remaining = [];
  for (const order of c.construction) {
    const def = BUILDING_BY_ID[order.building];
    if (!def) continue;
    // build speed follows infrastructure and the economy minister
    const minister = c.politics.ministers.find((m) => m.portfolio === "economy")?.competence ?? 0.5;
    const rate = (0.7 + c.infrastructure / 200 + minister * 0.3) * (1 - c.politics.unrest * 0.3);
    order.daysLeft -= days * rate;
    order.progress = Math.max(0, Math.min(1, 1 - order.daysLeft / def.buildDays));
    if (order.daysLeft <= 0) {
      // the rest of the bill is paid on completion
      c.economy.treasury -= def.cost * 0.8;
      const list = (c.industry[order.province] ??= []);
      const existing = list.find((b) => b.building === order.building);
      if (existing) {
        existing.level += 1;
      } else {
        list.push({
          id: `b-${c.iso3}-${order.province}-${list.length}-${order.building}`,
          building: order.building,
          province: order.province,
          level: 1,
          staffing: 0.55,
          condition: 1,
          builtOn: 0,
          enabled: true,
        });
      }
      done.push(def);
    } else {
      remaining.push(order);
    }
  }
  c.construction = remaining;
  return done;
}

/** Buildings that can be placed in a province, cheapest first. */
export function buildableHere(c: CountryState, province: ProvinceState) {
  return Object.values(BUILDING_BY_ID)
    .filter((b) => {
      const check = canBuild(c, b.id, province);
      return check.ok || check.reasonFa === "پیش‌پرداخت کافی نیست" || check.reasonFa === "صف ساخت پر است";
    })
    .sort((a, b) => a.cost - b.cost);
}
