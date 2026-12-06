export const WIDTH = 1080;
export const HEIGHT = 650;
export const STEP = 1 / 60;
export const LAST_WAVE = 50;
export const START_CREDITS = 300;
export const BASE_HEALTH = 25;

// Production coordinates are shared by rendering, hit testing and pathing.
export const ROUTE = [
  [-190, 518], [100, 518], [157, 461], [157, 333], [213, 277],
  [364, 277], [415, 224], [415, 145], [463, 97], [611, 97],
  [659, 145], [659, 359], [711, 411], [809, 411], [862, 358],
  [862, 271], [907, 226], [1009, 226], [1260, 226],
];

export const PADS = [
  [91, 445], [241, 453], [231, 356], [89, 344], [215, 211],
  [307, 212], [316, 348], [392, 318], [484, 221], [352, 137],
  [463, 44], [548, 167], [556, 44], [596, 272], [726, 237],
  [726, 322], [610, 407], [694, 485], [797, 479], [793, 341],
  [917, 389], [928, 304], [848, 198], [938, 156], [1009, 300],
].map(([x, y], id) => ({ id, x, y }));

export const TOWERS = [
  { name: 'Vulcan', role: 'Rapid fire', detail: 'Fast kinetic shots for runners and light targets.', color: '#fc9c53', cost: 75, range: 128, damage: 14, interval: .32, projectile: 520 },
  { name: 'Mortar', role: 'Area damage', detail: 'Heavy shells burst on impact and punish packed waves.', color: '#ffce70', cost: 120, range: 170, damage: 44, interval: 1.25, projectile: 275, splash: 40 },
  { name: 'Cryo', role: 'Slow field', detail: 'Chills enemies so other towers can fire longer.', color: '#65e4e5', cost: 95, range: 121, damage: 9, interval: .54, projectile: 415, slow: .48 },
];

export const ENEMIES = [
  { name: 'Raider', detail: 'Standard line unit', color: '#fd816c', health: 54, speed: 57, reward: 7, leak: 1, radius: 8 },
  { name: 'Skimmer', detail: 'Fast and fragile', color: '#fcce77', health: 33, speed: 96, reward: 8, leak: 1, radius: 7 },
  { name: 'Bulwark', detail: 'Armor blocks rapid fire', color: '#f78fc2', health: 118, speed: 36, reward: 13, leak: 2, radius: 10, armor: 6 },
  { name: 'Mender', detail: 'Regenerates while moving', color: '#a3e8a7', health: 92, speed: 51, reward: 12, leak: 2, radius: 9, regen: 8 },
  { name: 'Siege Core', detail: 'Boss with heavy armor', color: '#c6a3fc', health: 560, speed: 29, reward: 58, leak: 5, radius: 14, armor: 7 },
];

export const UPGRADE_FACTORS = [1, 1.65, 2.65];
export const MAX_TOWER_LEVEL = UPGRADE_FACTORS.length;
export const COMBINED_RELOAD_REDUCTION = .1;

export function towerRange(type, level) {
  return TOWERS[type].range + (level - 1) * 12;
}

export function towerCooldown(type, level, combined = false) {
  const cooldown = TOWERS[type].interval * (1 - .09 * (level - 1));
  return combined ? cooldown * (1 - COMBINED_RELOAD_REDUCTION) : cooldown;
}

export function upgradeCost(type, level) {
  return level < MAX_TOWER_LEVEL ? Math.round(TOWERS[type].cost * (level === 1 ? .85 : 1.3) / 5) * 5 : 0;
}

export function enemyType(wave, index) {
  if (wave % 5 === 0 && index === waveCount(wave) - 1) return 4;
  const roll = (index * 7 + wave * 3) % 20;
  if (wave >= 7 && roll < 3) return 3;
  if (wave >= 4 && roll < 7) return 2;
  if (wave >= 2 && roll < (wave >= 25 ? 17 : 13)) return 1;
  return 0;
}

export function waveCount(wave) {
  return 8 + Math.floor(wave * 1.06) + (wave % 5 === 0 ? 1 : 0);
}

export function waveInterval(wave) {
  return Math.max(.22, .74 - wave * .0105);
}

export function waveBounty(wave) {
  return 36 + wave * 2;
}

export function waveDifficulty(wave) {
  const level = Math.max(0, wave - 1);
  return { health: 1 + level * .071 + level * level * .0105, speed: 1 + level * .008 };
}















