// ============================================================
// WEAPON DATA — modular ballistic weapon architecture.
// Base platforms + attachment modifiers → computed stats.
// ============================================================

export const AMMO_TYPES = {
  '5.56x45': { speed: 920, drag: 0.00042, mass: 0.004, penetration: 0.55, tracer: 0xffd27a },
  '5.45x39': { speed: 880, drag: 0.00044, mass: 0.0036, penetration: 0.52, tracer: 0xffb060 },
  '9x19': { speed: 400, drag: 0.00065, mass: 0.0075, penetration: 0.3, tracer: 0xffe6a0 },
  '7.62x51': { speed: 840, drag: 0.00038, mass: 0.0097, penetration: 0.78, tracer: 0xffc060 },
  '7.62x39': { speed: 720, drag: 0.0005, mass: 0.0079, penetration: 0.58, tracer: 0xff9050 },
  '.45acp': { speed: 270, drag: 0.0008, mass: 0.015, penetration: 0.24, tracer: 0xffe6a0 },
};

export const WEAPONS = {
  m4a1: {
    id: 'm4a1', name: 'M4A1', class: 'assault',
    ammo: '5.56x45', damage: 26, rpm: 800, modes: ['auto', 'semi'], magSize: 30,
    reloadTactical: 2.1, reloadEmpty: 2.7, adsTime: 0.22, adsFov: 0.78, adsSensitivity: 0.62,
    hipSpread: 2.6, adsSpread: 0.32, spreadPerShot: 0.22, spreadRecovery: 6.5, maxSpread: 5.2,
    recoilUp: 1.15, recoilSide: 0.42, recoilRecovery: 8.5, cameraKick: 0.6,
    rangeFalloffStart: 42, rangeFalloffEnd: 95, minDamageMult: 0.55,
    penetration: 0.55, noiseRadius: 70, weight: 1, handling: 1,
    viewmodel: { barrel: 0.34, handguard: 0.26, stock: 0.24, optic: 'reddot', color: 0x2a2c26 },
  },
  ak74: {
    id: 'ak74', name: 'AK-74M', class: 'assault',
    ammo: '5.45x39', damage: 28, rpm: 650, modes: ['auto', 'semi'], magSize: 30,
    reloadTactical: 2.3, reloadEmpty: 2.9, adsTime: 0.25, adsFov: 0.8, adsSensitivity: 0.62,
    hipSpread: 2.9, adsSpread: 0.38, spreadPerShot: 0.3, spreadRecovery: 5.8, maxSpread: 5.8,
    recoilUp: 1.45, recoilSide: 0.58, recoilRecovery: 7.6, cameraKick: 0.75,
    rangeFalloffStart: 38, rangeFalloffEnd: 90, minDamageMult: 0.58,
    penetration: 0.52, noiseRadius: 72, weight: 1.06, handling: 0.94,
    viewmodel: { barrel: 0.36, handguard: 0.24, stock: 0.26, optic: 'iron', color: 0x2c221c },
  },
  mp5: {
    id: 'mp5', name: 'MP5A5', class: 'smg',
    ammo: '9x19', damage: 20, rpm: 800, modes: ['auto', 'burst', 'semi'], magSize: 30,
    reloadTactical: 1.9, reloadEmpty: 2.4, adsTime: 0.17, adsFov: 0.84, adsSensitivity: 0.7,
    hipSpread: 2.1, adsSpread: 0.3, spreadPerShot: 0.16, spreadRecovery: 7.5, maxSpread: 4.2,
    recoilUp: 0.82, recoilSide: 0.34, recoilRecovery: 9.5, cameraKick: 0.45,
    rangeFalloffStart: 22, rangeFalloffEnd: 55, minDamageMult: 0.45,
    penetration: 0.3, noiseRadius: 55, weight: 0.82, handling: 1.18,
    viewmodel: { barrel: 0.22, handguard: 0.18, stock: 0.16, optic: 'reddot', color: 0x24262a },
  },
  m110: {
    id: 'm110', name: 'M110 SASS', class: 'marksman',
    ammo: '7.62x51', damage: 62, rpm: 300, modes: ['semi'], magSize: 20,
    reloadTactical: 2.5, reloadEmpty: 3.1, adsTime: 0.3, adsFov: 0.42, adsSensitivity: 0.4,
    hipSpread: 4.2, adsSpread: 0.1, spreadPerShot: 0.5, spreadRecovery: 4.5, maxSpread: 7,
    recoilUp: 2.6, recoilSide: 0.75, recoilRecovery: 6.2, cameraKick: 1.25,
    rangeFalloffStart: 110, rangeFalloffEnd: 220, minDamageMult: 0.85,
    penetration: 0.78, noiseRadius: 90, weight: 1.25, handling: 0.82,
    viewmodel: { barrel: 0.46, handguard: 0.32, stock: 0.3, optic: 'scope', color: 0x30342c },
  },
  beretta: {
    id: 'beretta', name: 'M9A3', class: 'pistol',
    ammo: '9x19', damage: 22, rpm: 420, modes: ['semi'], magSize: 15,
    reloadTactical: 1.5, reloadEmpty: 2.0, adsTime: 0.14, adsFov: 0.88, adsSensitivity: 0.75,
    hipSpread: 2.2, adsSpread: 0.5, spreadPerShot: 0.32, spreadRecovery: 8, maxSpread: 5,
    recoilUp: 1.05, recoilSide: 0.5, recoilRecovery: 9, cameraKick: 0.6,
    rangeFalloffStart: 18, rangeFalloffEnd: 45, minDamageMult: 0.4,
    penetration: 0.3, noiseRadius: 50, weight: 0.55, handling: 1.25,
    viewmodel: { barrel: 0.14, handguard: 0.1, stock: 0.02, optic: 'iron', color: 0x26282c },
  },
  // ---- enemy-only platforms ----
  rpk: {
    id: 'rpk', name: 'RPK-74', class: 'lmg',
    ammo: '5.45x39', damage: 27, rpm: 600, modes: ['auto'], magSize: 45,
    reloadTactical: 3.4, reloadEmpty: 4.2, adsTime: 0.32, adsFov: 0.8, adsSensitivity: 0.6,
    hipSpread: 3.4, adsSpread: 0.55, spreadPerShot: 0.24, spreadRecovery: 5, maxSpread: 6.4,
    recoilUp: 1.5, recoilSide: 0.62, recoilRecovery: 7, cameraKick: 0.8,
    rangeFalloffStart: 45, rangeFalloffEnd: 100, minDamageMult: 0.6,
    penetration: 0.52, noiseRadius: 78, weight: 1.4, handling: 0.8,
    viewmodel: { barrel: 0.5, handguard: 0.3, stock: 0.3, optic: 'iron', color: 0x2c2420 },
  },
};

export const ATTACHMENTS = {
  suppressor: {
    id: 'suppressor', name: 'Suppressor', slot: 'muzzle',
    mods: { noiseRadius: -0.62, damage: -0.06, adsSpread: -0.05, recoilUp: -0.06, penetration: -0.05 },
    desc: '-62% detection radius, slightly reduced velocity damage.',
  },
  comp: {
    id: 'comp', name: 'Compensator', slot: 'muzzle',
    mods: { recoilUp: -0.22, recoilSide: -0.15, noiseRadius: 0.08 },
    desc: '-22% vertical recoil, -15% horizontal.',
  },
  reddot: {
    id: 'reddot', name: 'Red Dot Sight', slot: 'optic',
    mods: { adsTime: -0.06, adsSensitivity: 0.05 },
    desc: 'Faster ADS, improved target acquisition.',
  },
  acog: {
    id: 'acog', name: '4x Combat Optic', slot: 'optic',
    mods: { adsFov: -0.35, adsTime: 0.05, adsSensitivity: -0.12, adsSpread: -0.08 },
    desc: '4× magnification, tighter aimed fire.',
  },
  foregrip: {
    id: 'foregrip', name: 'Vertical Foregrip', slot: 'under',
    mods: { recoilSide: -0.28, spreadPerShot: -0.12 },
    desc: '-28% horizontal recoil and climb.',
  },
  ap_rounds: {
    id: 'ap_rounds', name: 'AP Rounds', slot: 'ammo',
    mods: { penetration: 0.3, damage: -0.05, maxSpread: 0.5 },
    desc: '+30% penetration through cover and armor.',
  },
  ext_mag: {
    id: 'ext_mag', name: 'Extended Magazine', slot: 'mag',
    mods: { magSize: 0.5, reloadTactical: 0.12, weight: 0.12 },
    desc: '+50% capacity, slower reload.',
  },
};

// Compute effective weapon stats = base × Σ(attachment modifiers)
export function computeStats(baseId, attachmentIds = []) {
  const base = WEAPONS[baseId];
  const stats = { ...base, attachments: attachmentIds.slice() };
  for (const id of attachmentIds) {
    const a = ATTACHMENTS[id];
    if (!a) continue;
    for (const [k, v] of Object.entries(a.mods)) {
      if (typeof stats[k] !== 'number') continue;
      if (['noiseRadius', 'damage', 'recoilUp', 'recoilSide', 'adsSpread', 'spreadPerShot', 'penetration', 'adsTime', 'adsFov', 'adsSensitivity', 'weight', 'reloadTactical', 'magSize'].includes(k)) {
        stats[k] = stats[k] * (1 + v);
      } else {
        stats[k] = stats[k] + v;
      }
    }
  }
  stats.magSize = Math.round(stats.magSize);
  stats.shotInterval = 60 / stats.rpm;
  return stats;
}

// Simple DPS-ish display metric for loadout screen
export function weaponScore(stats) {
  const dps = stats.damage * stats.rpm / 60;
  return {
    damage: Math.round(stats.damage),
    rate: Math.round(stats.rpm),
    control: Math.round(100 - stats.recoilUp * 22 - stats.recoilSide * 18),
    handling: Math.round(stats.handling * 82),
    dps: Math.round(dps),
  };
}
