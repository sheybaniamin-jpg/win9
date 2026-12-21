// ============================================================
// NAVIGATION — uniform grid baked from static colliders,
// A* with octile heuristic, string-pulled path smoothing.
// ============================================================
import * as THREE from 'three';

const V3 = THREE.Vector3;

export class NavGrid {
  constructor(bounds, cellSize = 1.25) {
    this.cell = cellSize;
    this.minX = bounds.min.x; this.minZ = bounds.min.z;
    this.w = Math.ceil((bounds.max.x - bounds.min.x) / cellSize);
    this.h = Math.ceil((bounds.max.z - bounds.min.z) / cellSize);
    this.blocked = new Uint8Array(this.w * this.h);
    this.cost = new Float32Array(this.w * this.h).fill(1);
  }

  idx(x, z) { return z * this.w + x; }
  worldToCell(x, z) {
    return {
      x: Math.floor((x - this.minX) / this.cell),
      z: Math.floor((z - this.minZ) / this.cell),
    };
  }
  cellToWorld(cx, cz) {
    return new V3(this.minX + (cx + 0.5) * this.cell, 0, this.minZ + (cz + 0.5) * this.cell);
  }
  inBounds(cx, cz) { return cx >= 0 && cz >= 0 && cx < this.w && cz < this.h; }

  // Bake: mark cells overlapped by ground-level static colliders.
  // Elevated geometry (roofs, platforms, upper containers, railings) is
  // ignored — actors walk beneath it.
  bake(physics) {
    this.blocked.fill(0);
    for (const c of physics.statics) {
      if (c.meta.ground) continue;
      if (c.min.y > 1.0) continue; // walkable underneath
      const a = this.worldToCell(c.min.x - 0.35, c.min.z - 0.35);
      const b = this.worldToCell(c.max.x + 0.35, c.max.z + 0.35);
      for (let z = Math.max(0, a.z); z <= Math.min(this.h - 1, b.z); z++)
        for (let x = Math.max(0, a.x); x <= Math.min(this.w - 1, b.x); x++)
          this.blocked[this.idx(x, z)] = 1;
    }
  }

  isBlocked(cx, cz) {
    if (!this.inBounds(cx, cz)) return true;
    return this.blocked[this.idx(cx, cz)] === 1;
  }

  // A* — returns array of world-space waypoints (smoothed) or null
  findPath(startWorld, endWorld, maxNodes = 2600) {
    const s = this.worldToCell(startWorld.x, startWorld.z);
    const e = this.worldToCell(endWorld.x, endWorld.z);
    if (!this.inBounds(s.x, s.z) || !this.inBounds(e.x, e.z)) return null;
    if (this.isBlocked(e.x, e.z)) {
      // find nearest walkable neighbor of goal
      const alt = this._nearestOpen(e.x, e.z);
      if (!alt) return null;
      e.x = alt.x; e.z = alt.z;
    }

    const open = new BinaryHeap();
    const came = new Map();
    const gScore = new Map();
    const startKey = this.idx(s.x, s.z);
    const endKey = this.idx(e.x, e.z);
    gScore.set(startKey, 0);
    open.push({ x: s.x, z: s.z, f: this._h(s.x, s.z, e.x, e.z), key: startKey });

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414],
    ];
    let visited = 0;

    while (open.size() > 0 && visited < maxNodes) {
      const cur = open.pop();
      if (cur.key === endKey) return this._reconstruct(came, cur, s, e, endWorld, startWorld);
      if (this.isBlocked(cur.x, cur.z) && cur.key !== startKey) continue;
      visited++;
      for (const [dx, dz, w] of dirs) {
        const nx = cur.x + dx, nz = cur.z + dz;
        if (!this.inBounds(nx, nz) || this.isBlocked(nx, nz)) continue;
        // prevent diagonal corner cutting
        if (dx !== 0 && dz !== 0 && (this.isBlocked(cur.x + dx, cur.z) || this.isBlocked(cur.x, cur.z + dz))) continue;
        const nk = this.idx(nx, nz);
        const tentative = gScore.get(cur.key) + w * this.cost[nk];
        if (tentative < (gScore.get(nk) ?? Infinity)) {
          came.set(nk, cur.key);
          gScore.set(nk, tentative);
          open.push({ x: nx, z: nz, f: tentative + this._h(nx, nz, e.x, e.z), key: nk });
        }
      }
    }
    // no full path: return best-effort path toward goal
    if (came.size > 0) {
      let bestKey = null, bestH = Infinity;
      for (const k of came.keys()) {
        const x = k % this.w, z = Math.floor(k / this.w);
        const hh = this._h(x, z, e.x, e.z);
        if (hh < bestH) { bestH = hh; bestKey = k; }
      }
      if (bestKey != null) {
        const x = bestKey % this.w, z = Math.floor(bestKey / this.w);
        return this._reconstruct(came, { x, z, key: bestKey }, s, e, this.cellToWorld(x, z), startWorld);
      }
    }
    return null;
  }

  _nearestOpen(cx, cz) {
    for (let r = 1; r <= 5; r++) {
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = cx + dx, nz = cz + dz;
          if (this.inBounds(nx, nz) && !this.isBlocked(nx, nz)) return { x: nx, z: nz };
        }
    }
    return null;
  }

  _h(x0, z0, x1, z1) {
    const dx = Math.abs(x0 - x1), dz = Math.abs(z0 - z1);
    return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
  }

  _reconstruct(came, cur, s, e, endWorld, startWorld) {
    const cells = [cur.key];
    let k = cur.key;
    while (came.has(k)) { k = came.get(k); cells.push(k); }
    cells.reverse();
    // to world points
    const pts = cells.map((k) => this.cellToWorld(k % this.w, Math.floor(k / this.w)));
    pts[0] = startWorld.clone().setY(0);
    pts[pts.length - 1] = endWorld.clone().setY(0);
    return this.smooth(pts);
  }

  // String pulling: drop intermediate points when direct segment is clear
  smooth(points) {
    if (points.length <= 2) return points;
    const out = [points[0]];
    let i = 0;
    while (i < points.length - 1) {
      let j = points.length - 1;
      for (; j > i + 1; j--) {
        if (this.segmentClear(points[i], points[j])) break;
      }
      out.push(points[j]);
      i = j;
    }
    return out;
  }

  segmentClear(a, b) {
    const d = b.clone().sub(a);
    const len = d.length();
    if (len < 1e-4) return true;
    d.divideScalar(len);
    const step = this.cell * 0.5;
    for (let t = 0; t <= len; t += step) {
      const p = a.clone().addScaledVector(d, t);
      const c = this.worldToCell(p.x, p.z);
      if (this.isBlocked(c.x, c.z)) return false;
    }
    return true;
  }
}

// Minimal binary heap for A*
class BinaryHeap {
  constructor() { this.data = []; }
  size() { return this.data.length; }
  push(node) {
    const d = this.data;
    d.push(node);
    let i = d.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (d[p].f <= d[i].f) break;
      [d[p], d[i]] = [d[i], d[p]];
      i = p;
    }
  }
  pop() {
    const d = this.data;
    const top = d[0];
    const last = d.pop();
    if (d.length > 0) {
      d[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < d.length && d[l].f < d[m].f) m = l;
        if (r < d.length && d[r].f < d[m].f) m = r;
        if (m === i) break;
        [d[m], d[i]] = [d[i], d[m]];
        i = m;
      }
    }
    return top;
  }
}
