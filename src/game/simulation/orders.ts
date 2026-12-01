/**
 * Army orders. The player selects a unit on the map, then right-clicks a
 * province to march there. This module turns the two clicks into a real path
 * through the province graph (breadth-first over adjacent owners, so an army
 * cannot teleport across the ocean).
 */

import type { CountryState, ProvinceState } from "../state/types";
import { orderMove } from "./military";

export interface ProvinceGraph {
  /** province id → neighbouring province ids (shared border or short sea hop) */
  adjacency: Map<number, number[]>;
  /** province id → owner */
  owner: Map<number, string>;
  byId: Map<number, ProvinceState>;
}

/** Build the adjacency graph once per world; provinces are small polygons. */
export function buildProvinceGraph(provinces: ProvinceState[]): ProvinceGraph {
  const byId = new Map(provinces.map((p) => [p.id, p]));
  const adjacency = new Map<number, number[]>();
  for (const p of provinces) adjacency.set(p.id, []);

  // grid bucketing keeps this O(n) instead of O(n²) over 2,000 provinces
  const cell = 3; // degrees
  const buckets = new Map<string, ProvinceState[]>();
  const key = (lon: number, lat: number) => `${Math.floor(lon / cell)}:${Math.floor(lat / cell)}`;
  for (const p of provinces) {
    const k = key(p.lon, p.lat);
    const arr = buckets.get(k) ?? [];
    arr.push(p);
    buckets.set(k, arr);
  }

  for (const p of provinces) {
    const cx = Math.floor(p.lon / cell);
    const cy = Math.floor(p.lat / cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const q of buckets.get(`${cx + dx}:${cy + dy}`) ?? []) {
          if (q.id <= p.id) continue;
          const d = distanceDeg(p, q);
          // land neighbours share a border; provinces on the same landmass are
          // connected even across a mountain range, while oceans still break it
          const limit = q.owner === p.owner ? 4.2 : 3.4;
          if (d <= limit) {
            adjacency.get(p.id)!.push(q.id);
            adjacency.get(q.id)!.push(p.id);
          }
        }
      }
    }
  }

  return { adjacency, owner: new Map(provinces.map((p) => [p.id, p.owner])), byId };
}

function distanceDeg(a: ProvinceState, b: ProvinceState): number {
  const dLon = Math.abs(a.lon - b.lon) * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const dLat = Math.abs(a.lat - b.lat);
  return Math.sqrt(dLon * dLon + dLat * dLat);
}

/**
 * Shortest legal route from one province to another.
 * `allowForeign` = the army may march through allied/neutral ground.
 */
export function findRoute(graph: ProvinceGraph, from: number, to: number, allowForeign = true): number[] | null {
  if (from === to) return [];
  const prev = new Map<number, number>();
  const seen = new Set<number>([from]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const next of graph.adjacency.get(cur) ?? []) {
      if (seen.has(next)) continue;
      if (!allowForeign && (graph.owner.get(next) ?? "") !== (graph.owner.get(from) ?? "")) continue;
      seen.add(next);
      prev.set(next, cur);
      if (next === to) {
        const path: number[] = [];
        let node = to;
        while (node !== from) {
          path.unshift(node);
          node = prev.get(node)!;
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

/** Give a unit a march order; returns false when there is no land route. */
export function orderUnitToProvince(c: CountryState, graph: ProvinceGraph, unitId: string, target: number): boolean {
  const u = c.military.units[unitId];
  if (!u) return false;
  // armies may cross their own country and allies; the route search stays
  // generous, the combat system decides what happens when they arrive
  const route = findRoute(graph, u.province, target, true);
  if (!route || route.length === 0) return false;
  orderMove(u, route);
  return true;
}

/** Entrench where they stand: a defensive order that builds fortification. */
export function entrench(c: CountryState, unitId: string) {
  const u = c.military.units[unitId];
  if (!u) return;
  u.path = [];
  u.route = [];
  u.moving = 0;
  u.stance = "defensive";
}

/** Merge two units of the same type standing in the same province. */
export function mergeUnits(c: CountryState, keepId: string, otherId: string): boolean {
  const a = c.military.units[keepId];
  const b = c.military.units[otherId];
  if (!a || !b || a.province !== b.province || a.type !== b.type) return false;
  const total = a.men + b.men;
  a.men = Math.min(a.maxMen, total);
  a.organisation = (a.organisation * a.men + b.organisation * b.men) / Math.max(total, 1);
  a.morale = (a.morale * a.men + b.morale * b.men) / Math.max(total, 1);
  delete c.military.units[otherId];
  return true;
}
