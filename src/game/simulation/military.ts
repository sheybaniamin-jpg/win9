/**
 * Military simulation — realistic manpower, movement, supply, combat.
 *
 * THE FIX for "soldier counts are not realistic": the manpower pool is derived
 * from the real population (male + fit share × mobilisation law), recruitment
 * is capped by both manpower and equipment, and the initial order of battle
 * comes from real active-duty strengths.
 */

import { MOBILISATION, UNIT_BY_ID, type UnitType } from "../data/military";
import { GOOD_BY_ID } from "../data/goods";
import { TERRAIN_FA } from "../data/terrain";
import type { BattleLogEntry, CountryState, ProvinceState, UnitState, WorldState } from "../state/types";
import { pickName } from "../data/names";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Maximum mobilisable manpower for a country. */
export function maxManpower(c: CountryState): number {
  const base = c.population * MOBILISATION.total * MOBILISATION.fitness;
  const laws = c.politics.laws.includes("conscription") ? 1.35 : 1;
  return Math.round(base * laws * c.modifiers.mobilisation);
}

/** Current mobilisation level as a share of the population. */
export function mobilisationShare(c: CountryState): number {
  const men = Object.values(c.military.units).reduce((s, u) => s + u.men, 0);
  return men / Math.max(c.population, 1);
}

/** Cost of raising one unit, in money/manpower/equipment. */
export function unitCost(c: CountryState, type: UnitType) {
  const money = type.cost * (c.currency.code === "USD" ? 1 : 1);
  return { money, manpower: type.manpower, equipment: type.equipment };
}

export function canRaise(c: CountryState, type: UnitType): { ok: boolean; reasonFa?: string } {
  if (c.military.manpower < type.manpower) return { ok: false, reasonFa: "نیروی انسانی کافی نیست" };
  if (c.economy.treasury < type.cost) return { ok: false, reasonFa: "بودجهٔ کافی نیست" };
  for (const eq of type.equipment) {
    const gs = c.economy.goods[eq.good];
    if (!gs || gs.stock < eq.qty) return { ok: false, reasonFa: `کمبود ${GOOD_BY_ID[eq.good].nameFa}` };
  }
  return { ok: true };
}

export function raiseUnit(c: CountryState, type: UnitType, province: number): UnitState | null {
  const check = canRaise(c, type);
  if (!check.ok) return null;
  c.economy.treasury -= type.cost;
  c.military.manpower -= type.manpower;
  for (const eq of type.equipment) {
    const gs = c.economy.goods[eq.good];
    if (gs) gs.stock -= eq.qty;
  }
  const id = `u-${c.iso3}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const ordinal = Object.keys(c.military.units).length + 1;
  const unit: UnitState = {
    id,
    type: type.id,
    name: `${type.nameFa} ${ordinal}`,
    country: c.iso3,
    province,
    men: type.manpower,
    maxMen: type.manpower,
    organisation: 0.55,
    morale: 0.7,
    supplies: 0.7,
    experience: 0,
    entrenchment: 0,
    stance: "defensive",
    path: [],
    route: [],
    moving: 0,
    general: pickName(c.culture, Math.floor(Math.random() * 1e9)),
    armyId: `a-${c.iso3}-0`,
    raisedOn: 0,
  };
  c.military.units[id] = unit;
  return unit;
}

/**
 * Equipment held by the standing army: how many units of each good the
 * current order of battle needs for one full set.
 */
export function equipmentNeeds(c: CountryState): Record<string, number> {
  const need: Record<string, number> = {};
  for (const u of Object.values(c.military.units)) {
    const t = UNIT_BY_ID[u.type];
    if (!t) continue;
    const scale = u.men / Math.max(t.manpower, 1);
    for (const eq of t.equipment) need[eq.good] = (need[eq.good] ?? 0) + eq.qty * scale;
  }
  return need;
}

/** Fill the initial depots so a country's existing army is actually equipped. */
export function seedMilitaryStock(c: CountryState) {
  const need = equipmentNeeds(c);
  for (const [good, qty] of Object.entries(need)) {
    const gs = c.economy.goods[good];
    if (!gs) continue;
    gs.stock = Math.max(gs.stock, qty);
  }
}

/**
 * Weekly procurement: ammunition, spare parts and vehicles are consumed by the
 * field army and bought back from the domestic market (or imported at the
 * world price when there is nothing at home). This is what ties the `arms`
 * and `vehicles` production chains to the military.
 */
export function procureEquipment(c: CountryState, world: WorldState, days: number) {
  const need = equipmentNeeds(c);
  for (const [good, required] of Object.entries(need)) {
    const gs = c.economy.goods[good];
    if (!gs) continue;
    // front-line consumption: a standing army burns ammunition, spare parts
    // and tyres, but a *full* equipment set lasts years — 0.3% a week is the
    // realistic order of magnitude (double in wartime)
    const burn = required * 0.003 * (days / 7) * (c.politics.warExhaustion > 0 ? 2 : 1);
    gs.stock = Math.max(0, gs.stock - burn);
    gs.consumed += burn;

    // keep a reserve of a third of a full set; buy the shortfall
    const target = required * 0.3;
    if (gs.stock >= target) continue;
    const missing = target - gs.stock;
    const unitPrice = Math.max(world.worldMarket[good]?.price ?? gs.priceUsd, 1);
    const affordable = Math.min(missing, (c.economy.treasury * 0.08) / unitPrice);
    if (affordable <= 0) continue;
    const cost = affordable * unitPrice;
    c.economy.treasury -= cost;
    c.economy.imports += cost;
    // NOTE: charged straight to the treasury; adding it to `spending.military`
    // as well would make the weekly budget pay for the same purchase twice.
    gs.stock += affordable;
    gs.imported += affordable;
  }
}

/** Daily upkeep: money, fuel, ammunition. */
export function dailyUpkeep(c: CountryState): number {
  let money = 0;
  for (const u of Object.values(c.military.units)) {
    const t = UNIT_BY_ID[u.type];
    if (!t) continue;
    const strength = u.men / Math.max(t.manpower, 1);
    money += t.upkeep * strength;
  }
  return money;
}

export function tickUpkeep(c: CountryState, days: number) {
  // called once a week with days = WEEK, so `upkeep` is already a weekly flow.
  // The old `* 7` multiplied it again and inflated the military budget line by
  // a factor of seven, which is why treasuries bled out.
  const upkeep = dailyUpkeep(c) * days;
  c.economy.treasury -= upkeep;
  c.economy.spending.military = upkeep;

  // supply consumption
  for (const u of Object.values(c.military.units)) {
    const t = UNIT_BY_ID[u.type];
    if (!t) continue;
    const need = (t.supply * days) / 30;
    const arms = c.economy.goods["arms"];
    if (arms) {
      if (arms.stock >= need * 0.02) {
        arms.stock -= need * 0.02;
        u.supplies = clamp(u.supplies + 0.05, 0, 1);
      } else {
        u.supplies = clamp(u.supplies - 0.08, 0, 1);
        u.organisation = clamp(u.organisation - 0.02, 0.1, 1);
      }
    }
  }
  // manpower regenerates slowly from the pool of the young
  c.military.maxManpower = maxManpower(c);
  const regain = c.population * 0.00002 * days;
  c.military.manpower = Math.min(c.military.maxManpower, c.military.manpower + regain);
}

/* ------------------------------------------------------------------ movement */

export function orderMove(u: UnitState, path: number[]) {
  u.route = [...path];
  u.path = path;
  u.moving = 0;
  u.stance = "offensive";
}

export function tickMovement(units: UnitState[], provinces: Map<number, ProvinceState>, day: number) {
  for (const u of units) {
    if (!u.path.length) continue;
    const target = provinces.get(u.path[0]);
    const current = provinces.get(u.province);
    if (!target || !current) {
      u.path = [];
      continue;
    }
    const t = UNIT_BY_ID[u.type];
    const speed = t?.speed ?? 20;
    const terrainFactor =
      target.terrain === "mountain" ? 0.4 : target.terrain === "forest" ? 0.6 : target.terrain === "desert" ? 0.7 : 1;
    const supplyFactor = 0.4 + target.supply * 0.6;
    const progress = (speed / 200) * terrainFactor * supplyFactor;
    u.moving += progress;
    if (u.moving >= 1) {
      // arrive
      u.province = target.id;
      u.moving = 0;
      u.path.shift();
      u.entrenchment = 0;
      if (!u.path.length) u.stance = "defensive";
    }
  }
}

/* ------------------------------------------------------------------ combat */

export interface BattleResult {
  province: number;
  attacker: string;
  defender: string;
  lossesA: number;
  lossesD: number;
  winner: "attacker" | "defender";
  summaryFa: string;
}

/**
 * Resolve combat in every province where two hostile armies meet.
 * Strength = men × organisation × morale × equipment × terrain × entrenchment.
 */
export function resolveBattles(
  world: WorldState,
  provinces: Map<number, ProvinceState>,
  atWarWith: (a: string, b: string) => boolean,
): BattleResult[] {
  const results: BattleResult[] = [];
  const byProvince = new Map<number, UnitState[]>();
  for (const c of Object.values(world.countries)) {
    for (const u of Object.values(c.military.units)) {
      const arr = byProvince.get(u.province) ?? [];
      arr.push(u);
      byProvince.set(u.province, arr);
    }
  }

  for (const [provId, units] of byProvince) {
    const prov = provinces.get(provId);
    if (!prov) continue;
    const attackers = units.filter((u) => u.country !== prov.owner && atWarWith(u.country, prov.owner));
    if (!attackers.length) continue;
    const defenders = units.filter((u) => u.country === prov.owner || u.country === prov.controller);
    const attacker = attackers[0].country;
    const defender = prov.owner;

    // An undefended province falls to the first hostile unit that walks in —
    // without this the war stalls forever because no battle ever starts.
    if (!defenders.length) {
      prov.controller = attacker;
      for (const war of Object.values(world.diplomacy?.wars ?? {})) {
        if (war.attacker === attacker && war.defender === defender) war.warScore = clamp(war.warScore + 3, -100, 100);
      }
      prov.unrest = clamp(prov.unrest + 0.3, 0, 1);
      const cA = world.countries[attacker];
      const cD = world.countries[defender];
      const summaryFa = `${cA?.nameFa ?? attacker} یکی از استان‌های ${cD?.nameFa ?? defender} را بدون مقاومت اشغال کرد.`;
      const entry: BattleLogEntry = {
        id: `b-${provId}-${world.day}-occ`,
        day: world.day,
        province: provId,
        attacker,
        defender,
        attackerStrength: attackers.reduce((s, u) => s + u.men, 0),
        defenderStrength: 0,
        lossesA: 0,
        lossesD: 0,
        result: "attacker",
        summaryFa,
      };
      if (cA) {
        cA.military.battles.unshift(entry);
        if (cA.military.battles.length > 200) cA.military.battles.pop();
      }
      if (cD) cD.military.battles.unshift(entry);
      world.log.unshift({
        id: world.day * 1000 + world.log.length,
        day: world.day,
        kind: "war",
        textFa: summaryFa,
        country: attacker,
      });
      results.push({ province: provId, attacker, defender, lossesA: 0, lossesD: 0, winner: "attacker", summaryFa });
      continue;
    }

    const strength = (list: UnitState[], defending: boolean) => {
      let total = 0;
      for (const u of list) {
        const t = UNIT_BY_ID[u.type];
        if (!t || !t.holdsGround) continue;
        const terrainDef =
          defending
            ? prov.terrain === "mountain" ? 1.45 : prov.terrain === "forest" ? 1.25 : prov.terrain === "hills" ? 1.2 : 1
            : prov.terrain === "desert" ? 0.85 : 1;
        const entrench = defending ? 1 + u.entrenchment * 0.35 : 1;
        total +=
          u.men *
          u.organisation *
          u.morale *
          u.supplies *
          (defending ? t.defence : t.attack) *
          terrainDef *
          entrench *
          (1 + u.experience * 0.4) *
          (world.countries[u.country]?.modifiers.combat ?? 1);
      }
      return total;
    };

    const sA = strength(attackers, false);
    const sD = strength(defenders, true);
    if (sA <= 0 || sD <= 0) continue;

    // Lanchester-style: losses proportional to the enemy's share of strength
    const ratio = sA / (sA + sD);
    const intensity = 0.02 + Math.random() * 0.02;
    let lossesA = 0;
    let lossesD = 0;
    for (const u of attackers) {
      const loss = u.men * intensity * (1 - ratio) * 2;
      u.men = Math.max(0, u.men - loss);
      lossesA += loss;
      u.organisation = clamp(u.organisation - 0.06 * (1 - ratio), 0.05, 1);
      u.morale = clamp(u.morale - 0.03 * (1 - ratio), 0.05, 1);
      u.experience = clamp(u.experience + 0.004, 0, 1);
    }
    for (const u of defenders) {
      const loss = u.men * intensity * ratio * 2;
      u.men = Math.max(0, u.men - loss);
      lossesD += loss;
      u.organisation = clamp(u.organisation - 0.06 * ratio, 0.05, 1);
      u.morale = clamp(u.morale - 0.03 * ratio, 0.05, 1);
      u.experience = clamp(u.experience + 0.004, 0, 1);
    }
    // entrenchment after a battle
    for (const u of defenders) u.entrenchment = clamp(u.entrenchment + 0.1, 0, 1);

    const winner: "attacker" | "defender" = sA > sD * 1.15 ? "attacker" : "defender";
    const cA = world.countries[attacker];
    const cD = world.countries[defender];
    if (cA) cA.military.casualties += lossesA;
    if (cD) cD.military.casualties += lossesD;

    // war score: +3 per province taken, -2 for a failed attack
    for (const war of Object.values(world.diplomacy?.wars ?? {})) {
      if (war.attacker === attacker && war.defender === defender) {
        war.warScore = clamp(war.warScore + (winner === "attacker" ? 3 : -2), -100, 100);
        war.casualtiesA += lossesA;
        war.casualtiesD += lossesD;
      } else if (war.attacker === defender && war.defender === attacker) {
        war.warScore = clamp(war.warScore + (winner === "attacker" ? -3 : 2), -100, 100);
        war.casualtiesA += lossesD;
        war.casualtiesD += lossesA;
      }
    }

    if (winner === "attacker") {
      prov.controller = attacker;
      prov.unrest = clamp(prov.unrest + 0.35, 0, 1);
      prov.damage = clamp(prov.damage + 0.1, 0, 1);
      // defenders retreat
      for (const u of defenders) {
        if (u.men < (UNIT_BY_ID[u.type]?.manpower ?? 1000) * 0.35) {
          delete (world.countries[u.country]?.military.units ?? {})[u.id];
        } else {
          u.stance = "retreating";
        }
      }
    } else {
      prov.damage = clamp(prov.damage + 0.05, 0, 1);
      for (const u of attackers) {
        if (u.men < (UNIT_BY_ID[u.type]?.manpower ?? 1000) * 0.3) {
          delete (world.countries[u.country]?.military.units ?? {})[u.id];
        } else {
          u.stance = "reserve";
        }
      }
    }

    const summaryFa =
      winner === "attacker"
        ? `حملهٔ ${cA?.nameFa ?? attacker} به ${cD?.nameFa ?? defender} در ${TERRAIN_FA[prov.terrain]} موفق بود؛ تلفات مدافع ${Math.round(lossesD).toLocaleString("fa-IR")}`
        : `${cD?.nameFa ?? defender} در ${TERRAIN_FA[prov.terrain]} خط را نگه داشت؛ تلفات مهاجم ${Math.round(lossesA).toLocaleString("fa-IR")}`;
    results.push({ province: provId, attacker, defender, lossesA, lossesD, winner, summaryFa });
    world.log.unshift({
      id: world.day * 1000 + world.log.length,
      day: world.day,
      kind: "war",
      textFa: summaryFa,
      country: attacker,
    });

    const entry: BattleLogEntry = {
      id: `b-${provId}-${world.day}-${Math.random().toString(36).slice(2, 6)}`,
      day: world.day,
      province: provId,
      attacker,
      defender,
      attackerStrength: Math.round(sA),
      defenderStrength: Math.round(sD),
      lossesA: Math.round(lossesA),
      lossesD: Math.round(lossesD),
      result: winner,
      summaryFa,
    };
    if (cA) {
      cA.military.battles.unshift(entry);
      if (cA.military.battles.length > 200) cA.military.battles.pop();
    }
    if (cD) {
      cD.military.battles.unshift(entry);
      if (cD.military.battles.length > 200) cD.military.battles.pop();
    }
  }
  return results;
}

/** Air superiority per province from air wings present nearby. */
export function computeAirSuperiority(world: WorldState, provinces: Map<number, ProvinceState>) {
  const air = new Map<string, number>();
  for (const c of Object.values(world.countries)) {
    let power = 0;
    for (const u of Object.values(c.military.units)) {
      const t = UNIT_BY_ID[u.type];
      if (t?.branch !== "air") continue;
      power += u.men * (u.organisation * 0.6 + 0.4) * (t.attack / 20);
    }
    air.set(c.iso3, power);
  }
  // total world air power → share per country → spread over its provinces
  const total = [...air.values()].reduce((s, v) => s + v, 0) || 1;
  for (const c of Object.values(world.countries)) {
    const share = (air.get(c.iso3) ?? 0) / total;
    for (const pid of c.provinces) {
      c.military.airSuperiority[pid] = clamp(share * 60, 0, 1);
    }
  }
}

/** Manpower report for the UI: who is available and where they come from. */
export function manpowerReport(c: CountryState) {
  const pool = maxManpower(c);
  const used = Object.values(c.military.units).reduce((s, u) => s + u.men, 0);
  return {
    population: c.population,
    pool,
    used,
    free: Math.max(0, pool - used),
    mobilisationShare: used / Math.max(c.population, 1),
    reserve: c.military.manpower,
    casualties: c.military.casualties,
    units: Object.values(c.military.units).length,
    divisions: Object.values(c.military.units).filter((u) => UNIT_BY_ID[u.type]?.holdsGround).length,
  };
}
