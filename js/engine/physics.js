// ============================================================
// PHYSICS — spatial-hash broadphase, swept-AABB movement,
// slab raycasts vs statics + dynamic entity boxes.
// Units: meters, seconds. Gravity 9.81 m/s².
// ============================================================
import * as THREE from 'three';

const CELL = 8; // spatial hash cell size (m)

class SpatialHash {
  constructor(cellSize = CELL) { this.cell = cellSize; this.map = new Map(); }
  _key(x, y, z) { return `${Math.floor(x / this.cell)},${Math.floor(y / this.cell)},${Math.floor(z / this.cell)}`; }
  insert(box, item) {
    const { min, max } = box;
    for (let x = Math.floor(min.x / this.cell); x <= Math.floor(max.x / this.cell); x++)
      for (let y = Math.floor(min.y / this.cell); y <= Math.floor(max.y / this.cell); y++)
        for (let z = Math.floor(min.z / this.cell); z <= Math.floor(max.z / this.cell); z++) {
          const k = `${x},${y},${z}`;
          let bucket = this.map.get(k);
          if (!bucket) { bucket = []; this.map.set(k, bucket); }
          bucket.push(item);
        }
  }
  query(min, max, out = []) {
    const seen = new Set();
    for (let x = Math.floor(min.x / this.cell); x <= Math.floor(max.x / this.cell); x++)
      for (let y = Math.floor(min.y / this.cell); y <= Math.floor(max.y / this.cell); y++)
        for (let z = Math.floor(min.z / this.cell); z <= Math.floor(max.z / this.cell); z++) {
          const bucket = this.map.get(`${x},${y},${z}`);
          if (bucket) for (const it of bucket) if (!seen.has(it)) { seen.add(it); out.push(it); }
        }
    return out;
  }
  clear() { this.map.clear(); }
}

let colliderId = 0;

export class Collider {
  constructor(min, max, material = 'concrete', meta = {}) {
    this.id = ++colliderId;
    this.min = min; this.max = max;
    this.material = material;      // surface class for audio/impacts/ballistics
    this.meta = meta;              // { penetrable, cover, mesh, ... }
    this.entity = meta.entity || null;
    this.center = new THREE.Vector3().addVectors(min, max).multiplyScalar(0.5);
    this.half = new THREE.Vector3().subVectors(max, min).multiplyScalar(0.5);
  }
  overlapsBox(min, max) {
    return this.min.x <= max.x && this.max.x >= min.x &&
           this.min.y <= max.y && this.max.y >= min.y &&
           this.min.z <= max.z && this.max.z >= min.z;
  }
}

export class PhysicsWorld {
  constructor() {
    this.statics = [];              // Collider[]
    this.dynamics = new Map();      // id -> Collider (entities: player, enemies, props)
    this.hash = new SpatialHash();
    this.dynamicHash = new SpatialHash();
    this.gravity = -9.81;
  }

  addStatic(min, max, material, meta = {}) {
    const c = new Collider(min.clone(), max.clone(), material, meta);
    this.statics.push(c);
    this.hash.insert(c, c);
    return c;
  }

  // Convenience: register a THREE.Box3 directly
  addStaticBox(box, material, meta = {}) { return this.addStatic(box.min, box.max, material, meta); }

  addDynamic(id, min, max, meta = {}) {
    const c = new Collider(min.clone(), max.clone(), meta.material || 'flesh', { ...meta, entity: meta.entity || id });
    this.dynamics.set(id, c);
    this.dynamicHash.insert(c, c);
    return c;
  }

  updateDynamic(id, min, max) {
    const c = this.dynamics.get(id);
    if (!c) return null;
    c.min.copy(min); c.max.copy(max);
    c.center.addVectors(min, max).multiplyScalar(0.5);
    c.half.subVectors(max, min).multiplyScalar(0.5);
    // cheap reinsert: clear + rebuild dynamic hash occasionally would be better;
    // for <64 dynamics full rebuild per frame is fine
    return c;
  }

  rebuildDynamicHash() {
    this.dynamicHash.clear();
    for (const c of this.dynamics.values()) this.dynamicHash.insert(c, c);
  }

  removeDynamic(id) { this.dynamics.delete(id); }

  // ---------- Raycasting ----------
  // Returns nearest hit: { dist, point, normal, collider, entity, material } or null
  raycast(origin, dir, maxDist = 200, opts = {}) {
    const ignore = opts.ignore || null;          // Set of entity ids / collider ids
    const mask = opts.mask || 'all';             // 'all' | 'static' | 'dynamic'
    const hitEntities = opts.hitEntities !== false;
    let best = null;

    const test = (c) => {
      if (ignore && (ignore.has(c.id) || (c.entity != null && ignore.has(c.entity)))) return;
      const t = rayAABB(origin, dir, c.min, c.max);
      if (t === null || t.t < 0 || t.t > maxDist) return;
      if (!best || t.t < best.dist) {
        best = {
          dist: t.t,
          point: origin.clone().addScaledVector(dir, t.t),
          normal: t.normal,
          collider: c,
          entity: c.entity,
          material: c.material,
        };
      }
    };

    if (mask !== 'dynamic') {
      // broadphase: sample cells along the ray
      const end = origin.clone().addScaledVector(dir, maxDist);
      const min = origin.clone().min(end); const max = origin.clone().max(end);
      const candidates = this.hash.query(min, max);
      for (const c of candidates) test(c);
    }
    if (mask !== 'static' && hitEntities) {
      const end = origin.clone().addScaledVector(dir, maxDist);
      const min = origin.clone().min(end); const max = origin.clone().max(end);
      for (const c of this.dynamicHash.query(min, max)) test(c);
    }
    return best;
  }

  // Line-of-sight check: true if clear of statics between a and b
  lineOfSight(a, b, ignore = null) {
    const dir = b.clone().sub(a);
    const dist = dir.length();
    if (dist < 1e-4) return true;
    dir.divideScalar(dist);
    const hit = this.raycast(a, dir, dist - 0.05, { mask: 'static', ignore });
    return !hit;
  }

  // ---------- Swept AABB movement ----------
  // aabb: {min, max} mutated in place. Returns { grounded, hitWall, hitCeiling, normal }
  moveAABB(aabb, delta, opts = {}) {
    const result = { grounded: false, hitWall: false, hitCeiling: false, normal: new THREE.Vector3(), pushed: [] };
    const margin = 0.001;
    const startY = aabb.min.y;
    const stepHeight = opts.stepHeight || 0;

    // Move axis by axis: X, Z, Y
    const axes = ['x', 'z', 'y'];
    for (const axis of axes) {
      const d = delta[axis];
      if (Math.abs(d) < 1e-9) continue;
      aabb.min[axis] += d; aabb.max[axis] += d;

      const pad = 0.15;
      const qmin = aabb.min.clone().subScalar(pad);
      const qmax = aabb.max.clone().addScalar(pad);
      const candidates = this.hash.query(qmin, qmax);
      for (const c of candidates) {
        if (opts.ignore && opts.ignore.has(c.id)) continue;
        if (!c.overlapsBox(aabb.min, aabb.max)) continue;
        // Auto-step: low curbs don't block horizontal movement — the Y pass
        // will seat the actor on top of them instead.
        if (axis !== 'y' && stepHeight > 0 &&
            c.max.y > startY + 0.03 && c.max.y <= startY + stepHeight + 0.03) {
          continue;
        }
        // resolve penetration on this axis only
        if (d > 0) {
          const pen = aabb.max[axis] - c.min[axis] + margin;
          aabb.min[axis] -= pen; aabb.max[axis] -= pen;
          if (axis === 'y') { result.hitCeiling = true; }
          else result.hitWall = true;
          result.normal[axis] = -1;
        } else {
          const pen = c.max[axis] - aabb.min[axis] + margin;
          aabb.min[axis] += pen; aabb.max[axis] += pen;
          if (axis === 'y') result.grounded = true;
          else result.hitWall = true;
          result.normal[axis] = 1;
        }
        result.pushed.push(c);
      }
    }
    return result;
  }

  // Overlap query (for explosions, pickups, triggers)
  overlapBox(min, max, filter = null) {
    const out = [];
    for (const c of this.hash.query(min, max)) if (c.overlapsBox(min, max) && (!filter || filter(c))) out.push(c);
    for (const c of this.dynamicHash.query(min, max)) if (c.overlapsBox(min, max) && (!filter || filter(c))) out.push(c);
    return out;
  }
}

// Ray vs AABB (slab method). Returns { t, normal } or null.
export function rayAABB(origin, dir, min, max) {
  let tmin = -Infinity, tmax = Infinity;
  const n = new THREE.Vector3();
  const o = [origin.x, origin.y, origin.z];
  const d = [dir.x, dir.y, dir.z];
  const mn = [min.x, min.y, min.z];
  const mx = [max.x, max.y, max.z];
  let hitAxis = 0, hitSign = 1;

  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < mn[i] || o[i] > mx[i]) return null;
    } else {
      const inv = 1 / d[i];
      let t1 = (mn[i] - o[i]) * inv;
      let t2 = (mx[i] - o[i]) * inv;
      let sign = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
      if (t1 > tmin) { tmin = t1; hitAxis = i; hitSign = sign; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  const t = tmin >= 0 ? tmin : tmax; // handle origin inside box
  if (t < 0) return null;
  const normal = new THREE.Vector3();
  normal.setComponent(hitAxis, hitSign);
  return { t, normal };
}
