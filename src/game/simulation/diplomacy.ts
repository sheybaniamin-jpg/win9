/**
 * Diplomacy: relations drift, alliance blocs, war declarations and peace.
 */

import { CULTURE_BY_ID } from "../data/cultures";
import { DIPLOMATIC_TIES } from "../data/ties";
import type { CountryState, DiplomaticState, RelationLevel, WarState, WorldState } from "../state/types";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function levelFor(value: number): RelationLevel {
  if (value <= -70) return "hostile";
  if (value < -10) return "neutral";
  if (value < 25) return "neutral";
  if (value < 55) return "warm";
  if (value < 80) return "friendly";
  return "allied";
}

const RIVALRY = new Set(DIPLOMATIC_TIES.hostile.map(([a, b]) => [a, b].sort().join("|")));

export function relationKey(a: string, b: string) {
  return [a, b].sort().join("|");
}

export function getRelation(d: DiplomaticState, a: string, b: string) {
  return d.relations[relationKey(a, b)] ?? { value: 0, level: "neutral" as RelationLevel, since: 0 };
}

export function setRelation(d: DiplomaticState, a: string, b: string, value: number, day: number) {
  const key = relationKey(a, b);
  const prev = d.relations[key]?.value ?? 0;
  const level = levelFor(value);
  d.relations[key] = {
    value: clamp(value, -100, 100),
    level,
    since: prev !== value ? day : d.relations[key]?.since ?? day,
  };
}

/** Cultures that share a language family are closer by default. */
export function cultureAffinity(a: CountryState, b: CountryState): number {
  const ca = CULTURE_BY_ID[a.culture];
  const cb = CULTURE_BY_ID[b.culture];
  if (!ca || !cb) return 0;
  if (ca.id === cb.id) return 25;
  if (ca.languageFamily === cb.languageFamily) return 12;
  if (ca.religions.some((r) => cb.religions.includes(r))) return 6;
  return 0;
}

export function tickDiplomacy(world: WorldState, days: number) {
  const d = world.diplomacy;
  const countries = Object.values(world.countries);
  for (let i = 0; i < countries.length; i++) {
    for (let j = i + 1; j < countries.length; j++) {
      const a = countries[i];
      const b = countries[j];
      const key = relationKey(a.iso3, b.iso3);
      const rel = d.relations[key] ?? { value: 0, level: "neutral" as RelationLevel, since: world.day };
      const affinity = cultureAffinity(a, b);
      const tradeBonus = d.tradeAgreements.some(([x, y]) => (x === a.iso3 && y === b.iso3) || (x === b.iso3 && y === a.iso3)) ? 8 : 0;
      const embargoPenalty = a.economy.embargoes.includes(b.iso3) ? -20 : 0;
      const borderTension = a.borders.includes(b.iso3) ? -3 : 0;
      const govMalus =
        (a.politics.government === "communist" && b.politics.government === "democratic") ||
        (b.politics.government === "communist" && a.politics.government === "democratic")
          ? -6
          : 0;

      // rivalries matter: without this every pair drifts back to "neutral"
      // within a few months and no AI ever declares war. Pairs that start
      // hostile (real-world rivalries) keep a grudge floor and drift slowly;
      // the rest converge on their affinity target as before.
      const rivalry = RIVALRY.has(key);
      const base = affinity + tradeBonus + embargoPenalty + borderTension + govMalus + world.diplomacy.tension * -8;
      const target = rivalry ? Math.min(base, -62) : base;
      const rate = rivalry ? 0.0015 : 0.004;
      const drift = (target - rel.value) * rate * days;
      const next = rel.value + drift;
      setRelation(d, a.iso3, b.iso3, next, world.day);
    }
  }

  // war status overrides relations
  for (const war of Object.values(d.wars)) {
    setRelation(d, war.attacker, war.defender, -100, world.day);
  }

  // world tension from wars
  d.tension = clamp(Object.keys(d.wars).length * 0.12 + countries.reduce((s, c) => s + c.politics.warExhaustion, 0) * 0.002, 0, 1);
}

export function declareWar(world: WorldState, attacker: string, defender: string): WarState {
  const d = world.diplomacy;
  const id = `w-${attacker}-${defender}-${world.day}`;
  const a = world.countries[attacker];
  const b = world.countries[defender];
  const alliesA = d.alliances.filter(([x]) => x === attacker).map(([, y]) => y);
  const alliesD = d.alliances.filter(([x]) => x === defender).map(([, y]) => y);
  const war: WarState = {
    id,
    attacker,
    defender,
    alliesA: alliesA.filter((x) => x !== defender),
    alliesD: alliesD.filter((x) => x !== attacker),
    startDay: world.day,
    warScore: 0,
    casualtiesA: 0,
    casualtiesD: 0,
    occupation: {},
    activeBattles: 0,
  };
  d.wars[id] = war;
  setRelation(d, attacker, defender, -100, world.day);
  if (a) a.politics.warExhaustion = Math.max(a.politics.warExhaustion, 0.05);
  if (b) b.politics.warExhaustion = Math.max(b.politics.warExhaustion, 0.05);
  world.log.unshift({
    id: world.log.length + 1,
    day: world.day,
    kind: "war",
    textFa: `${a?.nameFa ?? attacker} به ${b?.nameFa ?? defender} اعلان جنگ داد.`,
    country: attacker,
  });
  return war;
}

export function warBetween(world: WorldState, a: string, b: string): WarState | null {
  for (const war of Object.values(world.diplomacy.wars)) {
    const sideA = [war.attacker, ...war.alliesA];
    const sideB = [war.defender, ...war.alliesD];
    if ((sideA.includes(a) && sideB.includes(b)) || (sideA.includes(b) && sideB.includes(a))) return war;
  }
  return null;
}

export function atWar(world: WorldState, a: string, b: string): boolean {
  return warBetween(world, a, b) !== null;
}

export function proposeAlliance(world: WorldState, from: string, to: string): boolean {
  const d = world.diplomacy;
  const rel = getRelation(d, from, to);
  if (rel.value < 40) return false;
  d.alliances.push([from, to]);
  setRelation(d, from, to, Math.min(100, rel.value + 10), world.day);
  world.log.unshift({ id: world.log.length + 1, day: world.day, kind: "diplomacy", textFa: `پیمان اتحاد میان ${world.countries[from]?.nameFa} و ${world.countries[to]?.nameFa} بسته شد.`, country: from });
  return true;
}

/** Peace deal: the loser cedes occupied provinces according to war score. */
export function makePeace(world: WorldState, warId: string, transferProvinces: boolean) {
  const war = world.diplomacy.wars[warId];
  if (!war) return;
  const attackerWins = war.warScore > 0;
  if (transferProvinces) {
    for (const [provIdStr, occupier] of Object.entries(war.occupation)) {
      const provId = Number(provIdStr);
      const prov = world.provinces[provId];
      if (!prov) continue;
      const winner = attackerWins ? war.attacker : war.defender;
      if (occupier !== winner) continue;
      // hand the province over
      const oldOwner = world.countries[prov.owner];
      const newOwner = world.countries[winner];
      if (oldOwner) oldOwner.provinces = oldOwner.provinces.filter((p) => p !== provId);
      if (newOwner) newOwner.provinces.push(provId);
      prov.owner = winner;
      prov.controller = winner;
      prov.integration = 0.2;
      prov.unrest = Math.min(1, prov.unrest + 0.3);
    }
  }
  delete world.diplomacy.wars[warId];
  setRelation(world.diplomacy, war.attacker, war.defender, -30, world.day);
  world.log.unshift({
    id: world.log.length + 1,
    day: world.day,
    kind: "war",
    textFa: `صلح میان ${world.countries[war.attacker]?.nameFa} و ${world.countries[war.defender]?.nameFa} امضا شد.`,
  });
}
