/** Terrain labels and combat/supply modifiers. Matches the generator's terrain field. */

import type { Terrain } from "../state/types";

export const TERRAIN_FA: Record<Terrain, string> = {
  plains: "دشت",
  hills: "تپه‌ماهور",
  forest: "جنگل",
  rainforest: "جنگل بارانی",
  desert: "بیابان",
  mountain: "کوهستان",
  tundra: "توندرا",
};

export const TERRAIN_EN: Record<Terrain, string> = {
  plains: "Plains",
  hills: "Hills",
  forest: "Forest",
  rainforest: "Rainforest",
  desert: "Desert",
  mountain: "Mountain",
  tundra: "Tundra",
};

/** Defensive multiplier in combat: mountains are the classic force multiplier. */
export const TERRAIN_DEFENCE: Record<Terrain, number> = {
  plains: 1.0,
  hills: 1.22,
  forest: 1.18,
  rainforest: 1.25,
  desert: 0.95,
  mountain: 1.45,
  tundra: 1.05,
};

/** Movement multiplier — how fast units cross the province. */
export const TERRAIN_SPEED: Record<Terrain, number> = {
  plains: 1.0,
  hills: 0.72,
  forest: 0.62,
  rainforest: 0.45,
  desert: 0.8,
  mountain: 0.4,
  tundra: 0.55,
};

/** Agricultural and resource yield per terrain. */
export const TERRAIN_YIELD: Record<Terrain, number> = {
  plains: 1.0,
  hills: 0.8,
  forest: 0.65,
  rainforest: 0.55,
  desert: 0.2,
  mountain: 0.3,
  tundra: 0.1,
};
