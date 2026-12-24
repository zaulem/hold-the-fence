/**
 * Every fixed value that shapes the game. Tune the balance here;
 * the rest of the code should not contain loose numbers for game rules.
 */

export const MAX_FRAME_SECONDS = 0.05;

/** Playable area. The gate sits at z = 0; the base is z > 0, the wild is z < 0. */
export const WORLD = Object.freeze({
  MAX_X: 4.6,
  MIN_Z: -13,
  MAX_Z: 8,
  GATE_HALF_WIDTH: 1.25,
  FENCE_THICKNESS: 0.55,
});

/** Waypoints [x, z] that enemies follow, from the graveyard to the gate. */
export const ENEMY_PATH = Object.freeze([
  [-3, -15.5], [-3, -11], [3, -8.5], [3, -5], [0, -3], [0, -0.7],
]);

export const GATE = Object.freeze({ HEALTH: 30, REPAIR_AMOUNT: 18, REPAIR_MAX_BONUS: 4 });

export const HERO = Object.freeze({
  START_X: 0,
  START_Z: 3.4,
  START_COINS: 12,
  SPEED: 5.6,
  RANGE: 7,
  DAMAGE: 1,
  SHOTS_PER_SECOND: 2.2,
  PICKUP_RADIUS: 1.5,
  STUN_SECONDS: 0.5,
  MAX_HEALTH: 100,
  /** Lives never come back during a run; health does, after each wave. */
  LIVES: 3,
  RESPAWN_SECONDS: 3,
  RESPAWN_PROTECTION: 2,
  /** Pause between the last fall and the game over screen. */
  FINAL_FALL_SECONDS: 1.4,
  INVULNERABLE_SECONDS: 1.4,
  RADIUS: 0.35,
});

export const TOWER = Object.freeze({
  RANGE: 8.5,
  DAMAGE: 1.1,
  DAMAGE_PER_LEVEL: 0.85,
  SHOTS_PER_SECOND: 1.1,
  SPEED_PER_LEVEL: 0.2,
  POSITIONS: Object.freeze({ towerLeft: [-3.4, 1.2], towerRight: [3.4, 1.2] }),
});

/** `damage` is dealt to the gate and `heroDamage` to the hero. */
export const ENEMY_TYPES = Object.freeze({
  minion:  { health: 2.4, speed: 1.6,  damage: 1,  heroDamage: 15, coins: 2,  score: 10,  armor: 0,   scale: 0.72, radius: 0.42, firstWave: 1 },
  rogue:   { health: 1.8, speed: 2.9,  damage: 1,  heroDamage: 15, coins: 2,  score: 15,  armor: 0,   scale: 0.74, radius: 0.42, firstWave: 3 },
  warrior: { health: 9,   speed: 1.05, damage: 3,  heroDamage: 30, coins: 6,  score: 30,  armor: 0.6, scale: 0.98, radius: 0.6,  firstWave: 5 },
  mage:    { health: 7,   speed: 1.2,  damage: 2,  heroDamage: 15, coins: 6,  score: 40,  armor: 0,   scale: 0.9,  radius: 0.5,  firstWave: 7 },
  boss:    { health: 60,  speed: 0.75, damage: 8,  heroDamage: 50, coins: 40, score: 250, armor: 0.8, scale: 1.75, radius: 1.05, firstWave: 10 },
});

export const ENEMY = Object.freeze({
  MAX_ON_SCREEN: 25,
  HEALTH_GROWTH: 1.13,
  ARMOR_GROWTH: 0.12,
  /** Armor never blocks more than this share of a hit, so no build is useless. */
  MAX_ARMOR_SHARE: 0.7,
  ATTACK_INTERVAL: 1.2,
  SPAWN_SECONDS: 1.3,
  DEATH_SECONDS: 1.1,
  SUMMON_SECONDS: 0.8,
  MAGE_SUMMON_COUNT: 2,
  SLOW_SECONDS: 1.5,
});

export const WAVE = Object.freeze({
  FIRST_DELAY: 2,
  PAUSE: 4,
  SCORE_BONUS: 50,
  PERK_EVERY: 5,
  /** Time to read "wave cleared" before the upgrade dialog opens. */
  PERK_DELAY: 1.5,
  BOSS_EVERY: 10,
  MIN_SPAWN_INTERVAL: 0.38,
  BASE_SPAWN_INTERVAL: 1.1,
  SPAWN_INTERVAL_STEP: 0.07,
});

/** Shop pads. `growth` multiplies the price after each purchase. */
export const SHOP_PADS = Object.freeze([
  { id: 'towerLeft',  x: -3.45, z: 3.5, cost: 20, growth: 1.75, maxLevel: 5 },
  { id: 'towerRight', x: 3.45,  z: 3.5, cost: 20, growth: 1.75, maxLevel: 5 },
  { id: 'damage',     x: -3.45, z: 6.7, cost: 12, growth: 1.55, maxLevel: 12 },
  { id: 'fireRate',   x: -1.15, z: 6.7, cost: 12, growth: 1.6,  maxLevel: 8 },
  { id: 'magnet',     x: 1.15,  z: 6.7, cost: 18, growth: 1.8,  maxLevel: 5 },
  { id: 'repair',     x: 3.45,  z: 6.7, cost: 10, growth: 1.18, maxLevel: Infinity },
]);

export const SHOP = Object.freeze({
  PAD_SIZE: 2.15,
  /** Small delay so running across a pad does not spend coins. */
  STAND_SECONDS: 0.25,
  /** Coins paid per second, and how much faster it gets while standing still. */
  PAY_START_RATE: 20,
  PAY_ACCELERATION: 60,
  DAMAGE_PER_LEVEL: 0.5,
  FIRE_RATE_PER_LEVEL: 0.28,
  MAGNET_RADIUS_PER_LEVEL: 0.9,
});

/** Upgrades offered every WAVE.PERK_EVERY waves. */
export const PERKS = Object.freeze({
  extraArrow:  { maxLevel: 2 },
  bounce:      { maxLevel: 3 },
  critical:    { maxLevel: 4, chance: 0.15, multiplier: 2.5 },
  ice:         { maxLevel: 3, slowPerLevel: 0.18 },
  boots:       { maxLevel: 3, speed: 0.15 },
  luck:        { maxLevel: 3, chance: 0.25 },
  towerSpeed:  { maxLevel: 4, speed: 0.25 },
  autoRepair:  { maxLevel: 3, share: 0.2 },
});
export const PERK_CHOICES = 3;

export const PROJECTILE = Object.freeze({ SPEED: 19, BOUNCE_RADIUS: 3 });

export const COIN = Object.freeze({
  /** More coins than this per drop are merged into higher-value ones. */
  MAX_MESHES_PER_DROP: 5,
  FLY_SPEED: 15,
  LAND_SECONDS: 0.4,
});

export const STORAGE_KEYS = Object.freeze({
  BEST_SCORE: 'holdTheFence.bestScore',
  LANGUAGE: 'holdTheFence.language',
  TUTORIAL_DONE: 'holdTheFence.tutorialDone',
});
