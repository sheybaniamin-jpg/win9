/**
 * Monthly politics: legitimacy, unrest, inflation discontent, culture
 * integration, elections, coups — plus keeping the cabinet native.
 */

import { GOVERNMENT_BY_ID, IDEOLOGIES } from "../data/governments";
import { PORTFOLIOS, pickName } from "../data/names";
import { CULTURE_BY_ID } from "../data/cultures";
import type { CountryState, ProvinceState, WorldState } from "../state/types";
import { mulberry32 } from "./countries";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function tickPolitics(c: CountryState, provinces: ProvinceState[], world: WorldState, atWar = false) {
  const p = c.politics;
  const gov = GOVERNMENT_BY_ID[p.government];
  const e = c.economy;

  // ---- unrest grows from prices, unemployment and cultural friction
  let culturalFriction = 0;
  for (const cu of c.social.cultures) {
    if (cu.share < 0.02) continue;
    const provs = provinces.filter((pr) => cu.provinces.includes(pr.id));
    const avgInteg = provs.length ? provs.reduce((s, x) => s + x.integration, 0) / provs.length : cu.integration;
    culturalFriction += (1 - avgInteg) * cu.share;
  }
  const pricePressure = clamp(e.inflation * 2.2, 0, 0.5);
  const unemployment = clamp(e.unemploymentRate * 1.6, 0, 0.4);
  const warPressure = p.warExhaustion * 0.35;
  const repression = gov.authority * 0.25;

  const unrestTarget = clamp(
    pricePressure + unemployment + culturalFriction * 0.6 + warPressure - repression + gov.unrest,
    0,
    0.95,
  );
  p.unrest += (unrestTarget - p.unrest) * 0.25;

  // ---- legitimacy: competence of ministers, corruption, QoL
  const avgCompetence = p.ministers.reduce((s, m) => s + m.competence, 0) / Math.max(p.ministers.length, 1);
  const avgCorruption = p.ministers.reduce((s, m) => s + m.corruption, 0) / Math.max(p.ministers.length, 1);
  const qol = e.qualityOfLife;
  const legitimacyTarget = clamp(
    20 + avgCompetence * 45 + qol * 40 - avgCorruption * 25 - p.unrest * 30 + p.approval * 20,
    0,
    99,
  );
  p.legitimacy += (legitimacyTarget - p.legitimacy) * 0.12;

  // ---- stability follows legitimacy, unrest and inflation
  const stabilityTarget = clamp(
    p.legitimacy * 0.55 + (1 - p.unrest) * 45 - e.inflation * 40,
    1,
    99,
  );
  p.stability += (stabilityTarget - p.stability) * 0.2;

  // ---- province unrest
  for (const pr of provinces) {
    const local = pr.culture === c.culture ? 0 : (1 - pr.integration) * 0.6;
    const target = clamp(p.unrest * 0.8 + local + pr.damage * 0.3 + pr.bombing * 0.4 - pr.fort * 0.05, 0, 1);
    pr.unrest += (target - pr.unrest) * 0.15;
    // integration slowly rises in peaceful provinces
    if (pr.unrest < 0.2 && pr.controller === pr.owner) {
      pr.integration = clamp(pr.integration + 0.004, 0, 1);
    } else if (pr.unrest > 0.5) {
      pr.integration = clamp(pr.integration - 0.006, 0, 1);
    }
  }

  // ---- elections
  if (p.electionIn > 0) {
    p.electionIn -= 1;
    if (p.electionIn === 0) runElection(c);
  }

  // ---- coup risk
  if (p.stability < 18 && (p.government === "militaryJunta" || p.government === "authoritarian" || p.government === "oneParty") && Math.random() < 0.18) {
    performCoup(c);
  }

  // ---- ministers age; occasionally resign
  for (const m of p.ministers) {
    m.age += 1;
    m.yearsInOffice += 1;
    if (m.age > 75 && Math.random() < 0.2) {
      replaceMinister(c, m.id);
    }
  }

  // ---- war exhaustion: grows while the war lasts, decays in peace.
  // NOTE: it used to *only* decay, so no war could ever end from fatigue —
  // an AI defender would sit at 0 exhaustion for years with a −100 war score.
  if (atWar) {
    const drag = clamp(e.inflation * 0.6 + p.unrest * 0.5, 0, 0.6);
    p.warExhaustion = clamp(p.warExhaustion + 0.02 + drag * 0.02, 0, 1);
  } else if (p.warExhaustion > 0) {
    p.warExhaustion = clamp(p.warExhaustion - 0.03, 0, 1);
  }
}

export function runElection(c: CountryState) {
  const p = c.politics;
  const rand = mulberry32(Math.floor(Math.random() * 1e9));
  // government performance influences the result
  const performance = clamp(c.economy.qualityOfLife * 0.5 + (1 - p.unrest) * 0.3 + p.legitimacy / 200, 0, 1);
  let governingIdeology = p.parties.reduce((a, b) => (a.support >= b.support ? a : b)).ideology;
  const shift = (performance - 0.45) * 0.5;
  for (const party of p.parties) {
    const bonus = party.ideology === governingIdeology ? shift : -shift / Math.max(p.parties.length - 1, 1);
    party.support = clamp(party.support + bonus + (rand() - 0.5) * 0.05, 0.005, 0.9);
  }
  const sum = p.parties.reduce((s, x) => s + x.support, 0);
  for (const party of p.parties) {
    party.support /= sum;
    party.seats = Math.round(party.support * 300);
  }
  p.lastElectionResult = Object.fromEntries(p.parties.map((x) => [x.ideology, x.support]));
  governingIdeology = p.parties.reduce((a, b) => (a.support >= b.support ? a : b)).ideology;
  p.approval = clamp(performance, 0.05, 0.95);
  p.electionIn = 1200 + Math.round(rand() * 300);
  p.legitimacy = clamp(p.legitimacy + (performance - 0.5) * 15, 5, 99);
}

export function performCoup(c: CountryState) {
  const p = c.politics;
  p.government = "militaryJunta";
  p.legitimacy = 25;
  p.stability = 20;
  p.unrest = clamp(p.unrest + 0.2, 0, 1);
  p.electionIn = 0;
  // a coup government is staffed by the army: all ministers are replaced by
  // officers from the country itself
  p.ministers = PORTFOLIOS.map((port, i) => ({
    id: `min-${c.iso3}-${port.id}-coup-${i}`,
    portfolio: port.id,
    name: pickName(c.culture, Math.floor(Math.random() * 1e9)),
    culture: c.culture,
    birthCountry: c.iso3,
    age: 48 + Math.round(Math.random() * 15),
    competence: 0.3 + Math.random() * 0.5,
    loyalty: 0.7 + Math.random() * 0.3,
    corruption: Math.random() * 0.4,
    ideology: "nationalist",
    yearsInOffice: 0,
  }));
}

/**
 * Replace a minister — always with someone of the country's own culture who was
 * born in the country. This is the guard against the "foreign minister from
 * another country" bug coming back.
 */
export function replaceMinister(c: CountryState, ministerId: string) {
  const idx = c.politics.ministers.findIndex((m) => m.id === ministerId);
  if (idx < 0) return;
  const old = c.politics.ministers[idx];
  const rand = mulberry32(Math.floor(Math.random() * 1e9));
  const ideology = IDEOLOGIES[Math.floor(rand() * IDEOLOGIES.length)].id;
  c.politics.ministers[idx] = {
    id: `min-${c.iso3}-${old.portfolio}-${Math.floor(rand() * 1e6)}`,
    portfolio: old.portfolio,
    name: pickName(c.culture, Math.floor(rand() * 1e9)),
    culture: c.culture,
    birthCountry: c.iso3,
    age: 40 + Math.round(rand() * 25),
    competence: clamp(0.2 + rand() * 0.7, 0.15, 0.95),
    loyalty: clamp(0.4 + rand() * 0.6, 0.2, 1),
    corruption: rand() * 0.5,
    ideology,
    yearsInOffice: 0,
  };
}

/** Validation used by the save loader and tests: every minister must be native. */
export function validateCabinet(c: CountryState): string[] {
  const problems: string[] = [];
  for (const m of c.politics.ministers) {
    if (m.birthCountry !== c.iso3) {
      problems.push(`${m.name} (${m.portfolio}) was not born in ${c.iso3}`);
    }
    if (m.culture !== c.culture && !c.social.cultures.some((x) => x.culture === m.culture)) {
      problems.push(`${m.name} (${m.portfolio}) is from a foreign culture (${m.culture})`);
    }
  }
  return problems;
}

/** Culture label for the UI. */
export function cultureLabel(id: string, lang: "fa" | "en") {
  const c = CULTURE_BY_ID[id as keyof typeof CULTURE_BY_ID];
  if (!c) return id;
  return lang === "fa" ? c.nameFa : c.name;
}
