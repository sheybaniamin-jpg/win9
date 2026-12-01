/**
 * The weekly economy tick.
 *
 * Fixes implemented here:
 *  - Quality of life is a real HDI-like index with a breakdown (the "QoL is not
 *    realistic" bug), calibrated against real 1936/2024 values.
 *  - Production runs through real input/output chains, so a sawmill needs
 *    timber, a steel mill needs iron ore and coal, and so on ("more things to
 *    build, like forestry").
 *  - Wages, unemployment, the budget, debt and inflation are all modelled, and
 *    prices respond to shortages instead of being clamped.
 */

import { GOODS, GOOD_BY_ID, type GoodId } from "../data/goods";
import { BUILDING_BY_ID } from "../data/buildings";
import { LAWS } from "../data/governments";
import type { CountryState, ProvinceState, WorldState } from "../state/types";
import { updateLocalPrices, updateWorldMarket, updateExchangeRate, tradeOpportunities } from "./market";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Production scaling. Building output numbers are per level and per week; the
 * demand side is written in real consumption units (tonnes of grain per person
 * per year). Without this factor the world produced ~2% of what it ate, every
 * stockpile sat at zero and prices only ever went up. Inputs are scaled by the
 * same factor, so production chains keep their ratios.
 */
const VOLUME_SCALE = 30;

/** Distance in km between two lon/lat points. */
export function haversine(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const la1 = (a[1] * Math.PI) / 180;
  const la2 = (b[1] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* ------------------------------------------------------------------ production */

export interface ProductionReport {
  byGood: Record<string, { produced: number; capacity: number }>;
  powerDemand: number;
  powerSupply: number;
  jobs: number;
  filled: number;
  inputsShort: string[];
}

/**
 * Run all buildings of a country for one week. Each building needs inputs from
 * the national stockpile and power from the national grid; if either is short
 * it produces at reduced capacity (never magically at full output).
 */
export function runProduction(c: CountryState, provinces: ProvinceState[], buildings: { province: number; building: string; level: number; staffing: number; condition: number }[], techMods: CountryState["modifiers"]): ProductionReport {
  const report: ProductionReport = { byGood: {}, powerDemand: 0, powerSupply: 0, jobs: 0, filled: 0, inputsShort: [] };

  // 1) power first: power plants run before consumers
  let power = 0;
  const powerPlants = buildings.filter((b) => BUILDING_BY_ID[b.building]?.outputs.some((o) => o.good === "electricity"));
  const otherBuildings = buildings.filter((b) => !powerPlants.includes(b));

  const run = (b: (typeof buildings)[number], availablePower: number) => {
    const def = BUILDING_BY_ID[b.building];
    if (!def) return 0;
    const eff = b.level * b.staffing * (0.6 + 0.4 * b.condition);
    // inputs
    let inputFactor = 1;
    for (const inp of def.inputs) {
      const gs = c.economy.goods[inp.good];
      const need = inp.qty * eff * 7 * VOLUME_SCALE;
      if (!gs) {
        inputFactor = 0;
        continue;
      }
      // a factory can only run as far as its inputs reach
      if (gs.stock < need) {
        inputFactor = Math.min(inputFactor, gs.stock / Math.max(need, 1e-9));
        report.inputsShort.push(inp.good);
      }
    }
    // power
    let powerFactor = 1;
    const needPower = def.power * eff * 7;
    if (needPower > 0) {
      powerFactor = availablePower > 0 ? clamp(availablePower / needPower, 0, 1) : 0.3;
    }
    const utilization = inputFactor * powerFactor;
    if (utilization <= 0) return 0;

    // consume inputs
    for (const inp of def.inputs) {
      const gs = c.economy.goods[inp.good];
      if (!gs) continue;
      gs.stock = Math.max(0, gs.stock - inp.qty * eff * 7 * VOLUME_SCALE * utilization);
      gs.consumed += inp.qty * eff * 7 * VOLUME_SCALE * utilization;
    }
    // output
    for (const out of def.outputs) {
      const gs = c.economy.goods[out.good];
      if (!gs) continue;
      const qty = out.qty * eff * 7 * VOLUME_SCALE * utilization * (out.good === "electricity" ? techMods.powerOutput : techMods.productivity);
      gs.produced += qty;
      gs.stock += qty;
      const rec = (report.byGood[out.good] ??= { produced: 0, capacity: 0 });
      rec.produced += qty;
      rec.capacity += out.qty * eff * 7 * VOLUME_SCALE;
    }
    // jobs
    report.jobs += def.jobs * b.level;
    report.filled += def.jobs * b.level * clamp(b.staffing, 0, 1);
    return utilization;
  };

  // Electricity is a flow, not a stockpile: run the generators, then let the
  // factories draw from this week's output. Leftovers are lost (you cannot
  // warehouse a kilowatt-hour), which keeps generation and load balanced.
  const elec = c.economy.goods["electricity"];
  for (const b of powerPlants) run(b, 0);
  power = (elec?.produced ?? 0) + (elec?.stock ?? 0);
  report.powerSupply = power;
  for (const b of otherBuildings) {
    const def = BUILDING_BY_ID[b.building];
    report.powerDemand += (def?.power ?? 0) * b.level * 7 * VOLUME_SCALE;
  }
  let powerLeft = Math.max(power, 0);
  for (const b of otherBuildings) {
    const def = BUILDING_BY_ID[b.building];
    const used = run(b, powerLeft);
    const need = (def?.power ?? 0) * (b.level ?? 1) * 7 * VOLUME_SCALE * used;
    if (need > 0) {
      powerLeft -= need;
      if (elec) elec.consumed += need;
    }
  }
  if (elec) {
    elec.stock = 0;
    // unmet load shows up as shortage, not as a warehouse full of power
    const unmetPower = Math.max(0, powerLeft < 0 ? -powerLeft : 0);
    if (unmetPower > 0) report.inputsShort.push("electricity");
    elec.demand = elec.consumed + Math.max(0, report.powerDemand - (power - powerLeft));
  }
  return report;
}

/* ------------------------------------------------------------------ demand */

/** What the population wants to buy this week, given income and prices. */
export function computeDemand(c: CountryState, provinces: ProvinceState[], techMods: CountryState["modifiers"]) {
  const pop = c.population;
  const world = 1;
  const gdpPc = c.economy.gdpPerCapita;
  // income index relative to a world reference of $12,000
  const incomeIndex = Math.max(0.05, gdpPc / 12000);

  for (const g of GOODS) {
    const gs = c.economy.goods[g.id];
    if (!gs) continue;
    // perCapita is an annual figure; the tick is weekly
    const base = (g.perCapita * pop) / 52;
    const incomeFactor = Math.pow(incomeIndex, g.incomeElasticity);
    const ref = g.worldPrice * c.currency.rate;
    const priceRatio = Math.max(0.05, gs.price / Math.max(ref, 1e-9));
    // real demand curve — this is why domestic prices differ from world prices
    const priceFactor = Math.pow(priceRatio, -g.demandElasticity);
    let demand = base * incomeFactor * priceFactor;

    // essential goods are bought first even at ruinous prices
    if (g.essential > 0.7 && priceRatio > 2) demand *= 1 + (priceRatio - 2) * 0.08;

    // military demand for arms and fuel
    if (g.id === "arms") {
      const units = Object.values(c.military.units).length;
      demand += units * 0.35;
    }
    if (g.id === "oil" || g.id === "gas") {
      demand *= 1 + c.economy.industryShare * 0.4;
    }
    gs.demand = demand;
  }

  // ---- industrial demand: an economy that builds things actually uses
  // intermediate goods. Without this every mine and sawmill piled up stock
  // forever while steel, lumber and furniture stayed scarce.
  const industrialUse: Record<string, number> = {
    lumber: 6e-4, furniture: 8e-5, paper: 9e-5, steel: 9e-4, aluminium: 4e-5,
    cement: 6e-4, chemicals: 2.5e-4, plastics: 1.4e-4, fertilizer: 2.2e-4,
    machinery: 5e-5, vehicles: 5e-5, electronics: 3e-5, pharma: 6e-5,
    coal: 0.28, oil: 0.16,
    gas: 0.1, ironOre: 0.11, copper: 0.004, bauxite: 0.004, timber: 0.16,
    // mills, refineries and clothing workshops are intermediate consumers too
    textiles: 0.075, clothing: 0.02,
    cotton: 0.005,
    // livestock feed and industrial starch: most of the world's grain is not
    // eaten as grain, which is why the grain price is not purely a food price
    grain: 0.16, maize: 0.05,
  };
  for (const [gid, perCapita] of Object.entries(industrialUse)) {
    const gs = c.economy.goods[gid];
    if (!gs) continue;
    gs.demand += (perCapita * c.population) / 52 * (0.4 + c.economy.industryShare * 1.4);
  }

  // government consumption
  const govSpend = c.economy.spending;
  const publicShare = (govSpend.military * 52 * 0.6) / Math.max(c.economy.gdp, 1);
  const arms = c.economy.goods["arms"];
  if (arms) arms.demand += (c.economy.gdp * publicShare) / (c.economy.goods["arms"].priceUsd || 1) / 52;
}

/** Consume stock to satisfy demand; unmet demand raises prices and unrest. */
export function settleDemand(c: CountryState) {
  let unmet = 0;
  let total = 0;
  const shortage: string[] = [];
  for (const g of GOODS) {
    const gs = c.economy.goods[g.id];
    if (!gs) continue;
    // demand is expressed per week; production already added a week of output
    const want = gs.demand;
    const available = gs.stock + gs.produced;
    const got = Math.min(want, available);
    // a healthy economy keeps a working inventory (a few weeks of cover);
    // surplus beyond that is wasted rather than hoarded forever
    const keep = want * 1.6;
    gs.stock = Math.min(Math.max(0, available - got), keep);
    gs.consumed = got;
    if (want > 0) {
      total += want;
      unmet += want - got;
      if (got < want * 0.9) shortage.push(g.id);
      // scarcity feedback: prices rise when the shelf is bare
      const cover = gs.stock / Math.max(want, 1e-9);
      if (cover < 0.35) {
        gs.priceUsd *= 1 + (0.35 - cover) * 0.08 * (1 / Math.max(g.demandElasticity, 0.15) / 4);
        gs.price = gs.priceUsd * c.currency.rate;
      }
    }
  }
  return { unmet, total, shortage };
}

/* ------------------------------------------------------------------ quality of life */

/**
 * THE FIX for "quality of life is not realistic".
 *
 * A real HDI-like index (0..1) built from measured components, calibrated to
 * real 2024 and 1936 values, with the breakdown exposed to the UI so the player
 * can see *why* a country scores what it scores.
 */
export function computeQualityOfLife(c: CountryState, provinces: ProvinceState[]) {
  const gdpPc = c.economy.gdpPerCapita;
  // income: log scale, 1000 USD → 0, 90,000 USD → 0.95
  const income = clamp((Math.log10(Math.max(gdpPc, 300)) - 3) / (Math.log10(90000) - 3), 0, 0.98);

  const literacy = clamp(c.social.literacy, 0, 1);
  const health = clamp(c.social.health, 0, 1);
  const employment = clamp(1 - c.economy.unemploymentRate * 1.8, 0.2, 1);

  // food security from actual goods: calories from grain+maize+rice vs need
  const needCal = c.population * 365 * 2200 * 1e-6; // tonnes of grain equivalent
  const gotCal =
    (c.economy.goods["grain"]?.consumed ?? 0) * 365 +
    (c.economy.goods["maize"]?.consumed ?? 0) * 365 * 0.9 +
    (c.economy.goods["rice"]?.consumed ?? 0) * 365 * 1.1;
  const food = clamp(gotCal / Math.max(needCal, 1e-6), 0.2, 1.15);

  // security: war, unrest, bombing, crime
  const atWar = c.politics.warExhaustion > 0 ? 0.75 : 1;
  const unrestPenalty = clamp(1 - c.politics.unrest * 0.9, 0.2, 1);
  const bombing = provinces.length
    ? clamp(1 - provinces.reduce((s, p) => s + p.bombing + p.damage * 0.5, 0) / provinces.length, 0.2, 1)
    : 1;
  const security = atWar * unrestPenalty * bombing;

  // weights (HDI-ish, plus a food and security component)
  const parts = {
    income: income * 0.34,
    literacy: literacy * 0.19,
    health: health * 0.19,
    employment: employment * 0.1,
    food: clamp(food, 0, 1) * 0.1,
    security: security * 0.08,
  };
  const qol = clamp(
    parts.income + parts.literacy + parts.health + parts.employment + parts.food + parts.security,
    0.02,
    0.99,
  );

  c.economy.qolParts = {
    income: parts.income,
    literacy: parts.literacy,
    health: parts.health,
    employment: parts.employment,
    food: parts.food,
    security: parts.security,
  };
  c.economy.qualityOfLife = qol;

  // strata standards follow the index with a distribution spread
  const gini = 0.28 + (1 - c.politics.stability / 100) * 0.2;
  c.economy.classes.poorQoL = clamp(qol * (1 - gini), 0.02, 0.95);
  c.economy.classes.middleQoL = clamp(qol * (1 + gini * 0.25), 0.02, 0.98);
  c.economy.classes.richQoL = clamp(qol * (1 + gini * 0.55), 0.02, 0.99);
  c.social.happiness = clamp(qol * 0.7 + (c.politics.stability / 100) * 0.3, 0.05, 0.98);
  return qol;
}

/* ------------------------------------------------------------------ budget */

export function runBudget(c: CountryState) {
  const e = c.economy;
  const taxBase = e.gdp;
  const lawMods = lawEffects(c);
  const efficiency = 0.55 + (c.politics.ministers.find((m) => m.portfolio === "finance")?.competence ?? 0.5) * 0.35;
  // NOTE: the budget runs **weekly**, so revenue and spending are weekly flows.
  // Revenue is the annual tax take divided by 52 — treating it as weekly while
  // spending was annual (the old bug) drained every treasury into bankruptcy.
  // lawMods.taxEfficiency is a *delta* (e.g. +0.03 for a mixed economy), not a
  // multiplier — using it directly threw away 97% of the tax take.
  const revenue = (taxBase * e.taxRate * efficiency * (1 + (lawMods.taxEfficiency ?? 0)) * (1 - c.politics.unrest * 0.25)) / 52;
  const tariffRevenue = (e.imports / 52) * e.tariff * 0.8;
  e.taxRevenue = revenue;

  const spend =
    e.spending.military +
    e.spending.welfare +
    e.spending.infrastructure +
    e.spending.research +
    e.spending.administration;

  // unbalanced budgets are absorbed by debt, not by a bottomless overdraft
  const balance = revenue + tariffRevenue - spend;
  e.treasury += balance;
  e.lastBudgetDeficit = balance;
  if (e.treasury < 0) {
    const borrow = -e.treasury;
    e.treasury = 0;
    e.debt += borrow;
  }
  // finance debt: annual rate over a week
  const interest = (e.debt * e.debtRate) / 52;
  e.debt += interest;
  e.lastBudgetDeficit = balance - interest;

  // an unsustainable debt load forces austerity: spending is cut, unrest rises
  const debtRatio = e.debt / Math.max(e.gdp, 1);
  if (debtRatio > 1.2) {
    const cut = 0.06;
    e.spending.welfare *= 1 - cut;
    e.spending.infrastructure *= 1 - cut;
    e.spending.research *= 1 - cut;
    c.politics.unrest = clamp(c.politics.unrest + 0.006, 0, 1);
  }

  // credit rating reacts to debt/GDP and deficits
  const target = clamp(100 - debtRatio * 70 - (balance < 0 ? 15 : -5), 3, 99);
  e.creditRating += (target - e.creditRating) * 0.08;

  // inflation: money growth vs. real output, plus import prices and war
  const importInflation = 0.4 * (1 - (c.economy.imports / Math.max(c.economy.gdp * 0.3, 1)) * 0.3);
  const deficitPressure = balance < 0 ? (-balance / Math.max(e.gdp, 1)) * 0.6 : 0;
  const targetInflation =
    0.02 +
    deficitPressure +
    (c.currency.rate / Math.max(c.currency.rateYesterday, 1e-9) - 1) * -0.8 +
    (c.politics.unrest > 0.4 ? 0.03 : 0) +
    importInflation * 0.01;
  e.inflation += (targetInflation - e.inflation) * 0.15;
  e.inflationIndex *= 1 + e.inflation / 52;
  c.currency.inflation = e.inflation;
}

export function lawEffects(c: CountryState) {
  const out: Record<string, number> = {};
  for (const id of c.politics.laws) {
    const law = LAWS.find((l) => l.id === id);
    if (!law) continue;
    for (const [k, v] of Object.entries(law.effects)) {
      out[k] = (out[k] ?? 0) + (v as number);
    }
  }
  return out;
}

/** Per-capita cost of the active laws, weekly. */
export function lawCost(c: CountryState): number {
  let perCapita = 0;
  for (const id of c.politics.laws) {
    const law = LAWS.find((l) => l.id === id);
    if (law) perCapita += law.costPerCapita;
  }
  return perCapita * c.population;
}

/* ------------------------------------------------------------------ growth */

export function runGrowth(c: CountryState, provinces: ProvinceState[]) {
  const e = c.economy;
  const lawMods = lawEffects(c);
  const infra = c.infrastructure / 100;
  const edu = c.social.literacy;
  const open = c.modifiers.tradeCapacity;
  const war = c.politics.warExhaustion > 0 ? -0.03 : 0;
  const unrest = -c.politics.unrest * 0.08;
  const qol = e.qualityOfLife;
  const investment = (e.spending.infrastructure * 52) / Math.max(e.gdp, 1);

  const growth =
    0.012 +
    (lawMods.growth ?? 0) * 0.1 +
    (infra - 0.5) * 0.03 +
    (edu - 0.6) * 0.02 +
    (open - 1) * 0.02 +
    investment * 0.4 +
    (qol - 0.5) * 0.01 +
    war +
    unrest +
    (c.modifiers.growth - 1) * 0.02;

  e.gdpPerCapita *= 1 + growth / 52;
  e.gdp = e.gdpPerCapita * c.population;
  if (e.gdpHistory.length === 0 || e.gdpHistory[e.gdpHistory.length - 1] < e.gdp) {
    e.gdpHistory.push(e.gdp);
  } else {
    e.gdpHistory.push(e.gdp);
  }
  if (e.gdpHistory.length > 260) e.gdpHistory.shift();

  // sector shifts: industry and services grow, agriculture shrinks with income
  const income = Math.log10(Math.max(e.gdpPerCapita, 300));
  const agriTarget = clamp(0.55 - (income - 3) * 0.13, 0.02, 0.6);
  e.agricultureShare += (agriTarget - e.agricultureShare) * 0.01;
  const indTarget = clamp(0.32 - (income - 3) * 0.02, 0.14, 0.4);
  e.industryShare += (indTarget - e.industryShare) * 0.01;
  e.serviceShare = 1 - e.agricultureShare - e.industryShare;

  // unemployment follows growth
  const natural = 0.045 + c.politics.unrest * 0.05;
  e.unemploymentRate += (natural - growth * 0.6 - e.unemploymentRate) * 0.06;
  e.unemploymentRate = clamp(e.unemploymentRate, 0.01, 0.45);
  e.labour.unemployed = c.population * 0.55 * e.unemploymentRate;

  // population grows with income, health and peace
  const birthRate = 0.032 - income * 0.004;
  const deathRate = 0.016 - (c.social.health - 0.4) * 0.01;
  const warDeaths = c.politics.warExhaustion * 0.002;
  const popGrowth = birthRate - deathRate - warDeaths;
  c.population = Math.max(500, c.population * (1 + popGrowth / 52));
  if (c.popHistory.length > 260) c.popHistory.shift();
  c.popHistory.push(c.population);

  // social development follows spending
  const eduSpend = (e.spending.research * 52) / Math.max(e.gdp, 1) + (lawMods.literacy ?? 0) * 0.02;
  c.social.literacy = clamp(c.social.literacy + eduSpend * 0.6 - 0.0002, 0.1, 0.995);
  const healthSpend = (e.spending.welfare * 52) / Math.max(e.gdp, 1);
  c.social.health = clamp(c.social.health + healthSpend * 1.4 - 0.0004, 0.08, 0.99);
  c.social.lifeExpectancy = clamp(28 + c.social.health * 52 + c.social.literacy * 6, 25, 88);
  c.infrastructure = clamp(
    c.infrastructure + ((e.spending.infrastructure * 52) / Math.max(e.gdp, 1)) * 30 - 0.02 - c.politics.unrest * 0.06,
    5,
    99,
  );
}

/* ------------------------------------------------------------------ trade */

export function runTrade(c: CountryState, world: WorldState, neighbours: string[]) {
  const e = c.economy;
  const ops = tradeOpportunities(c, world);
  let exports = 0;
  let imports = 0;
  // The trade balance is real money: exports fill the treasury and the FX
  // reserves, imports have to be paid for out of them.
  const tradePower = clamp(c.modifiers.tradeCapacity, 0.4, 2);

  // NOTE: was sliced to 14 goods, so a country could only ever sell (or buy)
  // the first fourteen alphabetically — aluminium and vehicles were never
  // traded, factories starved, and their price drifted to 4× the reference.
  // Every good that has a surplus or a deficit is now tradable.
  for (const ex of ops.exportable.slice(0, 40)) {
    const gs = e.goods[ex.good];
    if (!gs) continue;
    // only the part of the surplus that can actually be shipped this week
    const volume = Math.min(ex.qty * 0.5, ex.qty) * tradePower;
    const value = volume * ex.priceUsd;
    exports += value;
    gs.exported += volume;
    c.currency.reserves += value * 0.85;
    e.treasury += value * 0.08;
  }

  for (const im of ops.importable.slice(0, 40)) {
    const gs = e.goods[im.good];
    if (!gs) continue;
    // a country can import as much as its reserves and export earnings allow
    const budget = c.currency.reserves * 0.25 + exports * 0.5;
    const wanted = Math.min(im.qty * 0.7, budget / Math.max(im.priceUsd, 1e-6));
    const volume = wanted * tradePower;
    const value = volume * im.priceUsd;
    if (value > c.currency.reserves + exports * 0.5) continue;
    imports += value;
    c.currency.reserves = Math.max(0, c.currency.reserves - value * 0.9);
    gs.imported += volume;
    gs.stock += volume;
  }
  e.exports = exports * 52;
  e.imports = imports * 52;
  return { exports, imports };
}

/* ------------------------------------------------------------------ main tick */

export function tickEconomy(c: CountryState, provinces: ProvinceState[], world: WorldState, day: number, neighbours: string[], dist: Map<string, number>) {
  const buildings = provinces.flatMap((p) =>
    (c.industry[p.id] ?? []).map((b) => ({
      province: p.id,
      building: b.building,
      level: b.level * (1 - p.damage * 0.7),
      staffing: b.staffing,
      condition: b.condition * (1 - p.bombing * 0.5),
    })),
  );

  // power plants first, then everything else
  const report = runProduction(c, provinces, buildings, c.modifiers);
  const { unmet, total, shortage } = (computeDemand(c, provinces, c.modifiers), settleDemand(c));

  // shortages feed unrest
  if (total > 0) {
    const shortPct = unmet / total;
    if (shortPct > 0.08) {
      c.politics.unrest = clamp(c.politics.unrest + shortPct * 0.05, 0, 1);
    }
  }
  runBudget(c);
  runGrowth(c, provinces);
  runTrade(c, world, neighbours);
  updateLocalPrices(c, world, dist);
  updateExchangeRate(c, world);
  computeQualityOfLife(c, provinces);
}
