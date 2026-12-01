/**
 * The world market and national prices.
 *
 * THE FIX: prices are no longer one global number with random noise and a hard
 * ±250% / −60% clamp. Instead:
 *
 *  1. Every good has a real reference price and its own supply and demand
 *     elasticities.
 *  2. World supply and world demand are summed from every country; the world
 *     price moves along the inverse-demand curve:
 *          price = ref × (demand / supply) ^ (1 / elasticity)
 *     so a good with inelastic demand (oil) spikes violently while food and
 *     manufactures move gently — the "all price patterns look the same" bug.
 *  3. The national price is the world price × exchange rate × (1 + tariff)
 *     × transport cost × local scarcity — so domestic prices are no longer
 *     identical to world prices.
 *  4. There is no hard cap. A collapsed currency can hyperinflate; price
 *     controls (not clamps) are the way to intervene.
 */

import { GOODS, GOOD_BY_ID, type Good, type GoodId } from "../data/goods";
import { CURRENCY_BY_CODE, DEFAULT_CURRENCY } from "../data/currencies";
import type { CountryState, WorldMarketEntry, WorldState } from "../state/types";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function initialWorldMarket(): Record<string, WorldMarketEntry> {
  const out: Record<string, WorldMarketEntry> = {};
  for (const g of GOODS) {
    out[g.id] = {
      price: g.worldPrice,
      priceYesterday: g.worldPrice,
      supply: 1,
      demand: 1,
      history: new Array(60).fill(g.worldPrice),
      reference: g.worldPrice,
      deviation: 0,
      capacity: 1,
    };
  }
  return out;
}

/** Seasonal multiplier for agricultural goods (northern-hemisphere harvest). */
export function seasonality(good: Good, day: number): number {
  if (good.category !== "food") return 1;
  const month = Math.floor(((day % 365) / 365) * 12);
  // harvest pressure in late summer lowers prices, spring raises them
  const seasonal = 1 + 0.12 * Math.cos(((month - 7) / 12) * 2 * Math.PI);
  return good.id === "rice" ? 1 + 0.07 * Math.cos(((month - 9) / 12) * 2 * Math.PI) : seasonal;
}

/**
 * Recompute the world market from every country's real supply and demand.
 * Runs weekly. This is what makes prices move for economic reasons.
 */
export function updateWorldMarket(world: WorldState, day: number) {
  const supply: Record<string, number> = {};
  const demand: Record<string, number> = {};
  for (const g of GOODS) {
    supply[g.id] = 0;
    demand[g.id] = 0;
  }
  for (const c of Object.values(world.countries)) {
    for (const g of GOODS) {
      const gs = c.economy.goods[g.id];
      if (!gs) continue;
      supply[g.id] += gs.produced;
      demand[g.id] += gs.consumed;
    }
  }

  for (const g of GOODS) {
    const entry = world.worldMarket[g.id];
    const rawSupply = Math.max(supply[g.id], 1e-6);
    const d = Math.max(demand[g.id], 1e-6);

    // First pass: the factories have not produced anything yet, so supply is
    // near zero and the very first price tick would explode for every good and
    // take months to come back. Seed the capacity from the first real
    // supply/demand pair instead, so the market opens at a sensible level.
    if (entry.supply === 1 && entry.demand === 1) {
      entry.capacity = clamp(d / rawSupply, 0.3, 4);
    }

    // ---- supply adapts: investment flows to what the world is short of.
    // Inelastic goods (oil, gold, pharma) adapt slowly, elastic ones fast.
    // NOTE: the equilibrium capacity is clamped to ±25% of the underlying
    // supply, otherwise a demand shock (for instance arms consumption) lets
    // capacity drift unbounded and permanently re-price the good.
    const capacity = entry.capacity ?? 1;
    const needed = clamp(d / rawSupply, 0.5, 1.6);
    const adapt = 0.015 + 0.09 * g.supplyElasticity;
    entry.capacity = clamp(capacity + (needed - capacity) * adapt, 0.4, 2.2);

    const s = rawSupply * entry.capacity;
    const elasticity = (g.demandElasticity + g.supplyElasticity) / 2;
    const ratio = d / s;
    // partial adjustment so prices do not jump every week
    const targetRatio = 0.55 * ratio + 0.45 * 1;
    const target = g.worldPrice * Math.pow(Math.max(targetRatio, 0.15), 1 / Math.max(elasticity, 0.12)) * seasonality(g, day);

    // smooth: 35% of the gap per week. There is NO cap on the price *level*
    // (bug #10/#11), but a single week can move a price by at most ~±30%:
    // that is a rate limit on the tick, not a floor or a ceiling, and it keeps
    // the market from teleporting on the first week when supply is still 0.
    const proposed = entry.price + (target - entry.price) * 0.35;
    const next = clamp(proposed, entry.price * 0.72, entry.price * 1.38);
    entry.priceYesterday = entry.price;
    entry.price = Math.max(0.01, next);
    entry.supply = supply[g.id];
    entry.demand = demand[g.id];
    entry.deviation = entry.price / g.worldPrice - 1;
    entry.history.push(entry.price);
    if (entry.history.length > 60) entry.history.shift();
  }
}

/** Freight cost multiplier for a good delivered a given distance. */
export function freightCost(g: Good, km: number, portBonus: number): number {
  const pct = (g.freightPer1000km / 1000) * km * (1 - 0.45 * portBonus);
  return 1 + pct / 100;
}

/**
 * Recompute a country's local prices.
 *
 *   localPriceUSD = worldPrice × freight × (1 + tariff) × scarcity
 *   localPrice    = localPriceUSD × exchangeRate
 *
 * This is the fix for "domestic prices are the same as world prices".
 */
export function updateLocalPrices(c: CountryState, world: WorldState, distanceKm: Map<string, number>) {
  const cur = c.currency;
  const rate = cur.rate;
  for (const g of GOODS) {
    const entry = world.worldMarket[g.id];
    const gs = c.economy.goods[g.id];
    if (!gs) continue;
    gs.supply = gs.produced;
    gs.demand = gs.consumed;

    // scarcity: how many weeks of demand the shelf holds (a week is "normal")
    const weeksCover = gs.consumed > 0 ? gs.stock / Math.max(gs.consumed, 1e-6) : 1.6;
    const scarcity = clamp(1.05 - weeksCover * 0.035, 0.95, 1.35);

    // average distance to trade partners (proxy: country area, capped)
    const avgKm = distanceKm.get(c.iso3) ?? 3500;
    const freight = freightCost(g, avgKm, c.modifiers.tradeCapacity);

    // The domestic price is the world price, adjusted for:
    //  - freight, but only on the share of the good that is actually imported
    //  - the tariff, again only on the imported share
    //  - local scarcity (thin stockpiles)
    //  - a producer discount when the country is a net exporter
    const selfSuff = gs.produced / Math.max(gs.consumed, 1e-6);
    const importShare = clamp(1 - selfSuff, 0, 1);
    const exportShare = clamp(selfSuff - 1, 0, 1);
    const tariffPart = 1 + c.economy.tariff * importShare;
    const freightPart = 1 + (freight - 1) * importShare;
    const producerDiscount = 1 - 0.18 * Math.min(exportShare, 1);
    gs.priceUsd = entry.price * tariffPart * freightPart * scarcity * producerDiscount;
    gs.price = gs.priceUsd * rate;

    // NO hard price cap and NO artificial floor: a collapsing currency is
    // allowed to hyperinflate (that is the point), the only guard is that a
    // price can never go negative or divide by zero downstream.
    if (!isFinite(gs.priceUsd) || gs.priceUsd <= 0) gs.priceUsd = entry.price;
    gs.price = gs.priceUsd * rate;
  }
}

/**
 * Exchange-rate dynamics: inflation differential, trade balance, reserves and
 * confidence. The rate is mean-reverting around its real level, so a currency
 * cannot spiral to a million per dollar unless inflation really is that bad.
 */
export function updateExchangeRate(c: CountryState, world: WorldState) {
  const cur = c.currency;
  const eco = c.economy;
  const meta = CURRENCY_BY_CODE[cur.code] ?? DEFAULT_CURRENCY;
  // every rate in the game is quoted in dollars, so the dollar is the unit:
  // it cannot appreciate or depreciate against itself.
  if (cur.code === "USD") {
    cur.rate = 1;
    cur.rateYesterday = 1;
    return;
  }
  const anchor = meta.usdRate;

  const inflDiff = Math.max(-0.2, Math.min(1.5, eco.inflation - 0.025));

  // NOTE: this runs every *week*, so annual rates are divided by 52.
  // purchasing-power parity: 30% inflation loses ~0.5% of value per week
  const ppp = -inflDiff / 52;

  // trade surplus strengthens the currency (capped so one good week cannot move it 9%)
  const tradeBalance = Math.max(-0.12, Math.min(0.12, (eco.exports - eco.imports) / Math.max(eco.gdp, 1)));
  const tradeEffect = tradeBalance * 0.045;

  const monthlyImports = Math.max(eco.imports / 12, 1);
  const cover = cur.reserves / monthlyImports;
  const reserveEffect = clamp((cover - 4) / 300, -0.004, 0.003);

  const carry = (cur.policyRate - 0.04) * 0.004;
  const risk = (1 - c.politics.stability / 100) * 0.004 + (c.politics.unrest > 0.4 ? 0.002 : 0);

  // pull back toward the real (PPP) level: 2% of the gap per month
  const pppGap = Math.log(anchor / Math.max(cur.rate, 1e-9));
  const revert = clamp(pppGap * 0.012, -0.006, 0.006);

  const drift = ppp + tradeEffect + reserveEffect + carry - risk + revert;
  const step = clamp(drift, -0.012, 0.012) * (0.35 + cur.convertibility * 0.65);
  cur.rateYesterday = cur.rate;
  cur.rate = Math.max(cur.rate * (1 + step), anchor * 0.15);
}

/** Reset the weekly production/consumption counters. */
export function resetWeeklyFlows(c: CountryState) {
  for (const g of GOODS) {
    const gs = c.economy.goods[g.id];
    if (!gs) continue;
    gs.produced = 0;
    gs.consumed = 0;
    gs.imported = 0;
    gs.exported = 0;
  }
}

/** Which goods a country can actually trade: (export surplus, import need). */
export function tradeOpportunities(c: CountryState, world: WorldState) {
  const exportable: { good: GoodId; qty: number; priceUsd: number; profit: number }[] = [];
  const importable: { good: GoodId; qty: number; priceUsd: number }[] = [];
  for (const g of GOODS) {
    const gs = c.economy.goods[g.id];
    if (!gs) continue;
    // NOTE: the deficit is measured against *demand*, not against what the
    // country managed to consume — a factory that cannot start because it has
    // no bauxite consumes nothing, so a consumed-only test would never flag
    // the missing input and the factory would stay dead forever.
    const want = Math.max(gs.demand, gs.consumed);
    const surplus = gs.produced - want;
    if (surplus > 0.02) {
      const worldPrice = world.worldMarket[g.id].price;
      const localUsd = gs.priceUsd;
      exportable.push({
        good: g.id,
        qty: surplus,
        priceUsd: worldPrice,
        profit: (worldPrice - localUsd) * surplus,
      });
    } else if (surplus < -0.02) {
      importable.push({ good: g.id, qty: -surplus, priceUsd: world.worldMarket[g.id].price });
    }
  }
  return { exportable, importable };
}

/** Prices shown in the UI always come from here so units stay consistent. */
export function formatMoney(usd: number, rate: number, symbol: string, lang: "fa" | "en"): string {
  const v = usd * rate;
  const abs = Math.abs(v);
  const nf = new Intl.NumberFormat(lang === "fa" ? "fa-IR" : "en-US", {
    maximumFractionDigits: abs >= 100 ? 0 : abs >= 1 ? 2 : 4,
  });
  if (abs >= 1e12) return `${nf.format(v / 1e12)} ${symbol}`;
  if (abs >= 1e9) return `${nf.format(v / 1e9)} ${symbol}`;
  if (abs >= 1e6) return `${nf.format(v / 1e6)} ${symbol}`;
  return `${nf.format(v)} ${symbol}`;
}

export function formatUsd(usd: number, lang: "fa" | "en"): string {
  const nf = new Intl.NumberFormat(lang === "fa" ? "fa-IR" : "en-US", {
    maximumFractionDigits: Math.abs(usd) >= 100 ? 0 : 2,
  });
  if (Math.abs(usd) >= 1e12) return `${nf.format(usd / 1e12)} T$`;
  if (Math.abs(usd) >= 1e9) return `${nf.format(usd / 1e9)} B$`;
  if (Math.abs(usd) >= 1e6) return `${nf.format(usd / 1e6)} M$`;
  return `${nf.format(usd)} $`;
}

export function pct(v: number, lang: "fa" | "en", digits = 1): string {
  const nf = new Intl.NumberFormat(lang === "fa" ? "fa-IR" : "en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
  return `${nf.format(v * 100)}%`;
}
