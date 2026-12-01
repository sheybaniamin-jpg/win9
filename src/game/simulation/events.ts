/** Fires data-driven events for the player and AI countries. */

import { EVENTS, type GameEvent } from "../data/events";
import type { CountryState, WorldState } from "../state/types";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function matches(ev: GameEvent, c: CountryState, world: WorldState): boolean {
  const cond = ev.conditions;
  if (!cond) return true;
  if (cond.minPop && c.population < cond.minPop) return false;
  if (cond.maxStability !== undefined && c.politics.stability > cond.maxStability) return false;
  if (cond.minUnrest !== undefined && c.politics.unrest < cond.minUnrest) return false;
  if (cond.minYear) {
    const year = Number(world.date.slice(0, 4));
    if (year < cond.minYear) return false;
  }
  if (cond.maxYear) {
    const year = Number(world.date.slice(0, 4));
    if (year > cond.maxYear) return false;
  }
  if (cond.government && !cond.government.includes(c.politics.government)) return false;
  if (cond.minGdpPc && c.economy.gdpPerCapita < cond.minGdpPc) return false;
  return true;
}

export function fireEvents(world: WorldState) {
  // one event per month at most for the player, plus a few for AI flavour
  const player = world.countries[world.player];
  if (player && Math.random() < 0.35) {
    const candidates = EVENTS.filter((e) => matches(e, player, world));
    if (candidates.length) {
      const total = candidates.reduce((s, e) => s + e.weight, 0);
      let r = Math.random() * total;
      for (const ev of candidates) {
        r -= ev.weight;
        if (r <= 0) {
          world.events.push({
            id: `ev-${world.day}-${ev.id}`,
            eventId: ev.id,
            country: player.iso3,
            day: world.day,
            expiresDay: world.day + 90,
          });
          break;
        }
      }
    }
  }
  // AI countries resolve their events automatically
  for (const c of Object.values(world.countries)) {
    if (c.isPlayer) continue;
    if (Math.random() > 0.02) continue;
    const candidates = EVENTS.filter((e) => matches(e, c, world));
    if (!candidates.length) continue;
    const ev = candidates[Math.floor(Math.random() * candidates.length)];
    const option = ev.options[Math.floor(Math.random() * ev.options.length)];
    applyEventEffects(c, option.effects, world);
  }
  // expire old events
  world.events = world.events.filter((e) => e.expiresDay > world.day);
}

export function applyEventEffects(c: CountryState, effects: GameEvent["options"][number]["effects"], world: WorldState) {
  if (effects.money) c.economy.treasury += effects.money;
  if (effects.stability) c.politics.stability = clamp(c.politics.stability + effects.stability, 1, 99);
  if (effects.legitimacy) c.politics.legitimacy = clamp(c.politics.legitimacy + effects.legitimacy, 1, 99);
  if (effects.unrest) c.politics.unrest = clamp(c.politics.unrest + effects.unrest, 0, 1);
  if (effects.gdpPct) c.economy.gdp *= 1 + effects.gdpPct;
  if (effects.inflation) c.economy.inflation = Math.max(0, c.economy.inflation + effects.inflation);
  if (effects.literacy) c.social.literacy = clamp(c.social.literacy + effects.literacy, 0.05, 0.99);
  if (effects.health) c.social.health = clamp(c.social.health + effects.health, 0.05, 0.99);
  if (effects.research) c.modifiers.research = Math.max(0.5, c.modifiers.research + effects.research);
  if (effects.manpower) c.military.manpower += effects.manpower;
  if (effects.equipment) c.military.equipment += effects.equipment;
}

export function chooseEventOption(world: WorldState, eventId: string, optionId: string) {
  const active = world.events.find((e) => e.id === eventId);
  if (!active) return;
  const c = world.countries[active.country ?? world.player];
  if (!c) return;
  const def = EVENTS.find((e) => e.id === active.eventId);
  if (!def) return;
  const option = def.options.find((o) => o.id === optionId);
  if (!option) return;
  if (option.cost && c.economy.treasury < option.cost) return;
  if (option.cost) c.economy.treasury -= option.cost;
  applyEventEffects(c, option.effects, world);
  world.events = world.events.filter((e) => e.id !== eventId);
  world.eventHistory.unshift({ id: active.eventId, day: world.day, titleFa: def.titleFa, choiceFa: option.labelFa });
  if (world.eventHistory.length > 100) world.eventHistory.pop();
  world.log.unshift({
    id: world.log.length + 1,
    day: world.day,
    kind: "event",
    textFa: `${def.titleFa} — ${option.labelFa}`,
    country: c.iso3,
  });
}
