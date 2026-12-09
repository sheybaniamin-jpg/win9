import { average } from './random.js';
export function emptyStats(id) {
  return { id, kills: 0, deaths: 0, assists: 0, damage: 0, headshots: 0, firstKills: 0, firstDeaths: 0, clutches: 0, multikills: 0, utilityDamage: 0, flashAssists: 0, kastRounds: 0, rounds: 0, matches: 0, wins: 0 };
}
export function playerRating(s) {
  if (!s.rounds) return 1;
  return Math.max(.1, .35 + s.kills / s.rounds * .65 + s.damage / s.rounds / 200 + s.kastRounds / s.rounds * .35 - s.deaths / s.rounds * .3 + s.firstKills / s.rounds * .3);
}
export function addStats(target, incoming) {
  for (const key of Object.keys(emptyStats(''))) if (key !== 'id') target[key] = (target[key] || 0) + (incoming[key] || 0);
  return target;
}
export const overall = p => Math.round(average(Object.values(p.attributes)));
export const teamStrength = (team, players) => average(team.lineup.map(id => players.find(p => p.id === id)).filter(Boolean).map(p => overall(p) * (.88 + p.form / 800 + p.morale / 1400 - p.fatigue / 1800)));
