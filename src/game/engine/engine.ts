/**
 * GameEngine — the fixed-step simulation.
 *
 * One tick = one day. Daily work is cheap (movement, combat, upkeep);
 * weekly work is the market and production; monthly work is politics,
 * research and AI. This mirrors the original design and keeps the frame rate
 * independent of the simulation speed.
 */

import type { ProvinceState, WorldState } from "../state/types";
import { tickEconomy, haversine } from "../simulation/economy";
import { updateWorldMarket, resetWeeklyFlows } from "../simulation/market";
import { tickPolitics } from "../simulation/politics";
import { tickResearch } from "../simulation/research";
import { resolveBattles, tickMovement, tickUpkeep, procureEquipment, computeAirSuperiority } from "../simulation/military";
import { tickDiplomacy, atWar } from "../simulation/diplomacy";
import { runAI } from "../ai/ai";
import { fireEvents } from "../simulation/events";
import { tickConstruction } from "../simulation/construction";
import { buildProvinceGraph, findRoute, type ProvinceGraph } from "../simulation/orders";
import { GOODS } from "../data/goods";

const WEEK = 7;
const MONTH = 30;

export interface EngineOptions {
  onLog?: (world: WorldState) => void;
  onTick?: (world: WorldState, days: number) => void;
}

export class GameEngine {
  world: WorldState;
  private provinceMap: Map<number, ProvinceState>;
  private running = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private opts: EngineOptions;
  private acc = 0;
  private lastTime = 0;
  /** the world must have run one full economy week before the UI shows output */
  private economyStarted = false;
  private graph: ProvinceGraph | null = null;
  private graphDay = -1;

  constructor(world: WorldState, opts: EngineOptions = {}) {
    this.world = world;
    this.opts = opts;
    this.provinceMap = new Map(world.provinces.map((p) => [p.id, p]));
    this.rebuildProvinceMap();
  }

  rebuildProvinceMap() {
    this.provinceMap = new Map(this.world.provinces.map((p) => [p.id, p]));
  }

  /** days per real second for each speed setting */
  speedDaysPerSecond(speed: number): number {
    switch (speed) {
      case 1: return 0.5;
      case 2: return 1.5;
      case 3: return 4;
      case 4: return 12;
      case 5: return 40;
      default: return 0;
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = Date.now();
    this.timer = setInterval(() => this.frame(), 100);
  }

  stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** call after conquest so borders/adjacency are recomputed */
  invalidateGraph() {
    this.graphDay = -1;
  }

  setWorld(world: WorldState) {
    this.world = world;
    this.rebuildProvinceMap();
  }

  private frame() {
    const now = Date.now();
    const dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const speed = this.world.speed;
    if (speed <= 0) return;
    this.acc += dt * this.speedDaysPerSecond(speed);
    const days = Math.floor(this.acc);
    if (days <= 0) return;
    this.acc -= days;
    // cap the work per frame so a tab that was asleep does not freeze
    this.advance(Math.min(days, 120));
  }

  /** Advance the simulation by a number of days (also used by tests). */
  advance(days: number) {
    for (let i = 0; i < days; i++) this.tick();
    this.opts.onTick?.(this.world, days);
  }

  private tick() {
    const w = this.world;
    w.day += 1;
    w.date = this.dateString(w.day);

    // ---- daily: economy flows and military
    // The first week is spent "priming" the economy: day 0 has no production
    // history, so the market would show every good at zero supply. Run one
    // economy pass immediately so the game opens with a working market.
    if (!this.economyStarted) {
      this.economyStarted = true;
      const dist = this.distanceMap();
      for (const c of Object.values(w.countries)) {
        const provinces = this.countryProvinces(c.iso3);
        resetWeeklyFlows(c);
        tickEconomy(c, provinces, w, Math.max(w.day, 1), this.neighbours(c.iso3), dist);
      }
      updateWorldMarket(w, Math.max(w.day, 1));
    }
    // expensive per-country lookups are hoisted out of the loop: the distance
    // table used to be recomputed 232 times every week
    const weekly = w.day % WEEK === 0 && w.day > 0;
    const dist = weekly ? this.distanceMap() : null;
    for (const c of Object.values(w.countries)) {
      const provinces = this.countryProvinces(c.iso3);
      if (weekly && dist) {
        resetWeeklyFlows(c);
        tickEconomy(c, provinces, w, w.day, this.neighbours(c.iso3), dist);
      }
      if (w.day % WEEK === 3) {
        tickUpkeep(c, WEEK);
        procureEquipment(c, w, WEEK);
      }
      const finished = tickConstruction(c, 1);
      for (const def of finished) {
        w.log.unshift({
          id: w.day * 1000 + w.log.length,
          day: w.day,
          kind: "economy",
          textFa: `${c.nameFa}: ${def.nameFa} ساخته شد.`,
          country: c.iso3,
        });
      }
      tickResearch(c, 1);
      if (w.day % MONTH === 0) {
        const war = this.countryAtWar(c.iso3);
        tickPolitics(c, provinces, w, war);
        runAI(w, c, this.provinceMap, this.neighbours(c.iso3), (from, to) =>
          findRoute(this.provinceGraph(), from, to, true),
        );
      }
    }

    if (w.day % WEEK === 0) {
      updateWorldMarket(w, w.day);
    }
    if (w.day % MONTH === 0) {
      tickDiplomacy(w, MONTH);
      fireEvents(w);
    }

    // ---- military movement and combat (every day)
    const allUnits = Object.values(w.countries).flatMap((c) => Object.values(c.military.units));
    tickMovement(allUnits, this.provinceMap, w.day);
    resolveBattles(w, this.provinceMap, (a, b) => atWar(w, a, b));
    if (w.day % WEEK === 0) computeAirSuperiority(w, this.provinceMap);

    // ---- world stats
    if (w.day % WEEK === 0) {
      let pop = 0;
      let gdp = 0;
      for (const c of Object.values(w.countries)) {
        pop += c.population;
        gdp += c.economy.gdp;
      }
      w.stats.totalPop = pop;
      w.stats.totalGdp = gdp;
      w.stats.wars = Object.keys(w.diplomacy.wars).length;
      w.stats.tension = w.diplomacy.tension;
    }

    // keep the log bounded
    if (w.log.length > 400) w.log.length = 400;
  }

  countryProvinces(iso: string): ProvinceState[] {
    const out: ProvinceState[] = [];
    for (const id of this.world.countries[iso]?.provinces ?? []) {
      const p = this.provinceMap.get(id);
      if (p) out.push(p);
    }
    return out;
  }

  /**
   * Neighbouring countries. The province adjacency graph knows real land
   * borders; the old version compared a province's owner to itself and
   * therefore returned an empty list for everyone — which is why no AI ever
   * declared war.
   */
  neighbours(iso: string): string[] {
    const c = this.world.countries[iso];
    if (!c) return [];
    this.ensureGraph();
    const out = new Set<string>();
    for (const id of c.provinces) {
      for (const n of this.graph!.adjacency.get(id) ?? []) {
        const owner = this.graph!.owner.get(n);
        if (owner && owner !== iso) out.add(owner);
      }
    }
    for (const b of c.borders) if (this.world.countries[b]) out.add(b);
    return [...out];
  }

  private ensureGraph() {
    if (!this.graph || this.graphDay !== this.world.provinces.length) {
      this.graph = buildProvinceGraph(this.world.provinces);
      this.graphDay = this.world.provinces.length;
    }
  }

  /** Shared adjacency graph (also used by the map for march orders). */
  provinceGraph(): ProvinceGraph {
    this.ensureGraph();
    return this.graph!;
  }

  /** Average distance from a country to its trade partners (for freight). */
  distanceMap(): Map<string, number> {
    const map = new Map<string, number>();
    for (const c of Object.values(this.world.countries)) {
      let total = 0;
      let n = 0;
      for (const partner of Object.keys(c.economy.tradePartners).slice(0, 6)) {
        const p = this.world.countries[partner];
        if (!p) continue;
        total += haversine(this.capitalLonLat(c.iso3), this.capitalLonLat(partner));
        n++;
      }
      map.set(c.iso3, n > 0 ? total / n : 3500);
    }
    return map;
  }

  capitalLonLat(iso: string): [number, number] {
    const c = this.world.countries[iso];
    if (!c) return [0, 0];
    const p = this.provinceMap.get(c.capital);
    return p ? [p.lon ?? 0, p.lat ?? 0] : [0, 0];
  }

  countryAtWar(iso: string): boolean {
    return Object.values(this.world.diplomacy.wars).some(
      (w) => w.attacker === iso || w.defender === iso || w.alliesA.includes(iso) || w.alliesD.includes(iso),
    );
  }

  dateString(day: number): string {
    // the start date depends on the scenario, not on the current date string
    const start = new Date(this.world.mode === "historical" ? "1936-01-01T00:00:00Z" : "2026-01-01T00:00:00Z");
    start.setDate(start.getDate() + day);
    return start.toISOString().slice(0, 10);
  }

  province(id: number) {
    return this.provinceMap.get(id);
  }

  /** Weekly production snapshot for the UI. */
  producedGoods(iso: string) {
    const c = this.world.countries[iso];
    if (!c) return [];
    return GOODS.map((g) => ({
      good: g,
      produced: c.economy.goods[g.id]?.produced ?? 0,
      consumed: c.economy.goods[g.id]?.consumed ?? 0,
      stock: c.economy.goods[g.id]?.stock ?? 0,
      price: c.economy.goods[g.id]?.price ?? 0,
    }));
  }
}
