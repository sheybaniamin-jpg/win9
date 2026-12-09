export const VERSION = 1;
export const ROLES = ['Entry Fragger', 'AWPer', 'In-Game Leader', 'Lurker', 'Support'];
export const ROLE_SHORT = { 'Entry Fragger': 'ENTRY', AWPer: 'AWPER', 'In-Game Leader': 'IGL', Lurker: 'LURKER', Support: 'SUPPORT' };
export const ATTRIBUTES = {
  aim: 'Aim', headshots: 'Headshot accuracy', reaction: 'Reaction time', sense: 'Game sense',
  positioning: 'Positioning', movement: 'Movement', utility: 'Utility usage', clutch: 'Clutch ability',
  consistency: 'Consistency', teamwork: 'Teamwork', communication: 'Communication', leadership: 'Leadership',
};
export const REGIONS = ['Europe', 'Americas', 'Asia-Pacific', 'MENA', 'CIS'];
export const COUNTRIES = {
  Europe: [['SE','Sweden'], ['DK','Denmark'], ['DE','Germany'], ['FR','France'], ['PL','Poland'], ['FI','Finland'], ['GB','United Kingdom'], ['NO','Norway']],
  Americas: [['BR','Brazil'], ['US','United States'], ['CA','Canada'], ['AR','Argentina']],
  'Asia-Pacific': [['JP','Japan'], ['AU','Australia'], ['KR','South Korea'], ['MN','Mongolia'], ['CN','China']],
  MENA: [['IR','Iran'], ['TR','Türkiye'], ['SA','Saudi Arabia'], ['IL','Israel']],
  CIS: [['UA','Ukraine'], ['KZ','Kazakhstan'], ['UZ','Uzbekistan']],
};
export const TRAINING = [
  { id: 'aim', name: 'Precision aim', icon: 'crosshair', attributes: ['aim', 'headshots', 'reaction'], description: 'First-bullet accuracy, tracking and faster reactions.' },
  { id: 'recoil', name: 'Recoil control', icon: 'scan-line', attributes: ['aim', 'consistency'], description: 'Reliable sprays and better long-range engagements.' },
  { id: 'movement', name: 'Movement lab', icon: 'footprints', attributes: ['movement', 'positioning'], description: 'Counter-strafing, spacing and cleaner entries.' },
  { id: 'utility', name: 'Utility protocols', icon: 'flame', attributes: ['utility', 'teamwork'], description: 'Site executes, pop flashes and coordinated grenades.' },
  { id: 'sense', name: 'VOD & game sense', icon: 'brain', attributes: ['sense', 'positioning'], description: 'Read rotations and make smarter mid-round decisions.' },
  { id: 'tactics', name: 'Team tactics', icon: 'route', attributes: ['teamwork', 'sense', 'leadership'], description: 'Connected defaults, better trading and decisive calls.' },
  { id: 'communication', name: 'Communication', icon: 'radio', attributes: ['communication', 'teamwork'], description: 'Clear information, better trades and a united team.' },
  { id: 'clutch', name: 'Clutch scenarios', icon: 'swords', attributes: ['clutch', 'consistency'], description: 'Composure and decision-making under pressure.' },
  { id: 'maps', name: 'Map knowledge', icon: 'map', attributes: ['positioning', 'sense', 'utility'], description: 'Angles, timing and deeper Observatory knowledge.' },
  { id: 'recovery', name: 'Rest & recovery', icon: 'heart-pulse', attributes: [], description: 'Reduce fatigue and rebuild morale before match day.' },
];
export const TACTICS = [
  { id: 'default', name: 'Structured default', description: 'Spread across the map, gather information, then commit.', icon: 'network' },
  { id: 'rush-a', name: 'Fast A execute', description: 'An explosive five-player hit with coordinated utility.', icon: 'zap' },
  { id: 'split', name: 'Mid-to-B split', description: 'Fight for mid control and attack B from two directions.', icon: 'git-fork' },
  { id: 'fake', name: 'Sell the fake', description: 'Draw a rotation toward A, then hit the open B site.', icon: 'shuffle' },
  { id: 'slow', name: 'Patient contact', description: 'Low-information map control and a late site finish.', icon: 'timer' },
];
export const FACILITIES = [
  { id: 'training', name: 'Performance center', icon: 'dumbbell', baseCost: 24000, description: 'Improves daily attribute development by 12% per level.' },
  { id: 'academy', name: 'Academy hub', icon: 'graduation-cap', baseCost: 16000, description: 'Adds 18% development speed per level to academy players.' },
  { id: 'analysis', name: 'Analysis suite', icon: 'monitor', baseCost: 20000, description: 'Improves tactical preparation and scouting speed.' },
  { id: 'recovery', name: 'Recovery studio', icon: 'heart-pulse', baseCost: 14000, description: 'Reduces daily fatigue and increases morale recovery.' },
];
export const SPONSORS = [
  { id: 'nexora', name: 'NEXORA', sector: 'Gaming peripherals', color: '#b295ff', weekly: 6200, bonus: 10000, winBonus: 750, reputation: 30, duration: 90 },
  { id: 'pulse', name: 'PULSE', sector: 'Performance nutrition', color: '#c3e790', weekly: 4100, bonus: 6500, winBonus: 400, reputation: 20, duration: 60 },
  { id: 'orbital', name: 'ORBITAL', sector: 'PC hardware', color: '#8dc5ff', weekly: 12000, bonus: 22000, winBonus: 1800, reputation: 60, duration: 120 },
  { id: 'forma', name: 'FORMA', sector: 'Esports apparel', color: '#f3ac81', weekly: 7800, bonus: 12000, winBonus: 1000, reputation: 45, duration: 90 },
  { id: 'bitwave', name: 'BITWAVE', sector: 'Digital services', color: '#7ad8c3', weekly: 19000, bonus: 35000, winBonus: 2500, reputation: 78, duration: 180 },
];
export const WEAPONS = {
  'Glock-18': { category: 'Pistol', cost: 0, damage: 25, accuracy: .62, range: 17, reward: 300, recoil: .16 },
  'USP-S': { category: 'Pistol', cost: 0, damage: 29, accuracy: .68, range: 22, reward: 300, recoil: .12 },
  P250: { category: 'Pistol', cost: 300, damage: 35, accuracy: .67, range: 21, reward: 300, recoil: .2 },
  'Desert Eagle': { category: 'Pistol', cost: 700, damage: 50, accuracy: .74, range: 30, reward: 300, recoil: .34 },
  'MAC-10': { category: 'SMG', cost: 1050, damage: 28, accuracy: .72, range: 16, reward: 600, recoil: .2 },
  MP9: { category: 'SMG', cost: 1250, damage: 27, accuracy: .76, range: 19, reward: 600, recoil: .18 },
  'Galil AR': { category: 'Rifle', cost: 1800, damage: 31, accuracy: .77, range: 31, reward: 300, recoil: .25 },
  FAMAS: { category: 'Rifle', cost: 2050, damage: 30, accuracy: .79, range: 31, reward: 300, recoil: .22 },
  'AK-47': { category: 'Rifle', cost: 2700, damage: 37, accuracy: .86, range: 38, reward: 300, recoil: .25 },
  'M4A1-S': { category: 'Rifle', cost: 2900, damage: 34, accuracy: .9, range: 38, reward: 300, recoil: .16 },
  'SSG 08': { category: 'Sniper', cost: 1700, damage: 68, accuracy: .83, range: 48, reward: 300, recoil: .35 },
  AWP: { category: 'Sniper', cost: 4750, damage: 110, accuracy: .92, range: 58, reward: 100, recoil: .55 },
  Nova: { category: 'Shotgun', cost: 1050, damage: 73, accuracy: .7, range: 10, reward: 900, recoil: .3 },
  Negev: { category: 'Machine gun', cost: 1700, damage: 33, accuracy: .65, range: 26, reward: 300, recoil: .4 },
};
export const EQUIPMENT = {
  armor: { name: 'Kevlar + helmet', cost: 1000, category: 'Equipment' }, kit: { name: 'Defuse kit', cost: 400, category: 'Equipment' },
  smoke: { name: 'Smoke grenade', cost: 300, category: 'Grenade' }, flash: { name: 'Flashbang', cost: 200, category: 'Grenade' },
  he: { name: 'HE grenade', cost: 300, category: 'Grenade' }, molotov: { name: 'Incendiary', cost: 400, category: 'Grenade' },
};
export const DEFAULT_SETTINGS = { language: 'en', graphics: 'high', resolution: 1, shadows: true, textures: 'high', effects: 'high', modelDetail: 'high', showFps: false, sound: false, volume: .3, reduceMotion: false };
export const GRAPHICS = { low: { resolution: .75, shadows: false, textures: 'low', effects: 'low', modelDetail: 'low' }, medium: { resolution: 1, shadows: true, textures: 'medium', effects: 'medium', modelDetail: 'medium' }, high: { resolution: 1, shadows: true, textures: 'high', effects: 'high', modelDetail: 'high' }, ultra: { resolution: 1.5, shadows: true, textures: 'ultra', effects: 'ultra', modelDetail: 'high' } };
