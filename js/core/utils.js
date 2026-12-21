// ============================================================
// CORE UTILITIES — math, springs, pooling, event bus, RNG
// ============================================================

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (min, max) => min + Math.random() * (max - min);
export const randInt = (min, max) => Math.floor(rand(min, max + 1));
export const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const degToRad = (d) => (d * Math.PI) / 180;
export const radToDeg = (r) => (r * 180) / Math.PI;
export const smoothstep = (t) => t * t * (3 - 2 * t);

// Deterministic RNG (mulberry32) for level generation / scatter
export class RNG {
  constructor(seed = 1337) { this.s = seed >>> 0; }
  next() {
    this.s |= 0; this.s = (this.s + 0x6D2B79F5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + this.next() * (b - a); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
}

// Critically-tunable damped spring (recoil, weapon sway, camera kick)
export class Spring {
  constructor(stiffness = 120, damping = 14, value = 0) {
    this.k = stiffness; this.d = damping;
    this.value = value; this.velocity = 0; this.target = value;
  }
  impulse(v) { this.velocity += v; }
  update(dt) {
    // semi-implicit Euler, stable for large dt with substepping
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = (this.target - this.value) * this.k - this.velocity * this.d;
      this.velocity += a * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
}

// Generic object pool (bullets, decals, particles, audio voices)
export class Pool {
  constructor(factory, reset, initial = 32) {
    this.factory = factory; this.reset = reset;
    this.free = []; this.active = [];
    for (let i = 0; i < initial; i++) this.free.push(factory());
  }
  acquire() {
    const o = this.free.pop() || this.factory();
    this.active.push(o);
    return o;
  }
  release(o) {
    const i = this.active.indexOf(o);
    if (i >= 0) this.active.splice(i, 1);
    this.reset && this.reset(o);
    this.free.push(o);
  }
  forEach(fn) { for (let i = this.active.length - 1; i >= 0; i--) fn(this.active[i], i); }
  clear() { while (this.active.length) this.release(this.active[0]); }
}

export class EventBus {
  constructor() { this.map = new Map(); }
  on(evt, fn) {
    if (!this.map.has(evt)) this.map.set(evt, new Set());
    this.map.get(evt).add(fn);
    return () => this.off(evt, fn);
  }
  off(evt, fn) { this.map.get(evt)?.delete(fn); }
  emit(evt, data) {
    const set = this.map.get(evt);
    if (set) for (const fn of set) fn(data);
  }
}

// Cooldown / state timer helper used by AI and weapons
export class Timer {
  constructor(duration = 0) { this.t = duration; this.duration = duration; }
  start(duration = this.duration) { this.t = duration; }
  tick(dt) { this.t = Math.max(0, this.t - dt); return this.t <= 0; }
  get done() { return this.t <= 0; }
  get progress() { return this.duration > 0 ? 1 - this.t / this.duration : 1; }
}

// Angle helpers (wrap to [-PI, PI])
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function angleLerp(a, b, t) { return a + wrapAngle(b - a) * t; }
export function dampAngle(a, b, lambda, dt) { return angleLerp(a, b, 1 - Math.exp(-lambda * dt)); }
