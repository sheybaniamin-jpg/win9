export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const average = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

// A serializable, deterministic PRNG. No match decision uses Math.random().
export class Random {
  constructor(seed = 42) { this.seed = seed >>> 0; }
  next() {
    let t = this.seed += 0x6d2b79f5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  int(min, max) { return Math.floor(this.next() * (max - min + 1)) + min; }
  chance(p) { return this.next() < p; }
  pick(list) { return list[this.int(0, list.length - 1)]; }
  shuffle(list) { return [...list].sort(() => 0).map(v => ({ v, k: this.next() })).sort((a, b) => a.k - b.k).map(x => x.v); }
}
export function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
