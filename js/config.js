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

export const GATE = Object.freeze({
  HEALTH: 30,
  HEALTH_PER_LEVEL: 10,
  /** Each level also repairs this share of the full health, but never less than the minimum. */
  REPAIR_SHARE: 0.4,
  REPAIR_MINIMUM: 18,
});

export const HERO = Object.freeze({
  START_X: 0,
  START_Z: 3.4,
  START_COINS: 12,
  SPEED: 5.6,
  RANGE: 7,
  DAMAGE: 1,
  SHOTS_PER_SECOND: 2.2,
  PICKUP_RADIUS: 2.2,
  STUN_SECONDS: 0.5,
  MAX_HEALTH: 100,
  /** Lives never come back during a run; health does, after each wave. */
  LIVES: 3,
  RESPAWN_SECONDS: 2,
  RESPAWN_PROTECTION: 2,
  /** Pause between the last fall and the game over screen. */
  FINAL_FALL_SECONDS: 1.4,
  INVULNERABLE_SECONDS: 1.4,
  RADIUS: 0.35,
});

export const TOWER = Object.freeze({
  RANGE: 8.5,
  DAMAGE: 2,
  /** Multiplies the damage of every level, because enemy health also grows by a percentage. */
  DAMAGE_GROWTH: 1.35,
  SHOTS_PER_SECOND: 1.1,
  SPEED_PER_LEVEL: 0.05,
  MAX_LEVEL_SPEED: 1.6,
  SPECIALIZATION_LEVEL: 5,
  POSITIONS: Object.freeze({ towerLeft: [-3.4, 1.2], towerRight: [3.4, 1.2] }),
});

/** Choices at TOWER.SPECIALIZATION_LEVEL. `damage` and `speed` multiply the base values. */
export const TOWER_SPECIALIZATIONS = Object.freeze({
  heavy:  { damage: 2.4, speed: 0.55, ignoresArmor: true, splashRadius: 0 },
  arcane: { damage: 0.75, speed: 0.8, ignoresArmor: false, splashRadius: 2.2 },
});
/** Share of the damage that a splash deals to everyone except the main target. */
export const SPLASH_SHARE = 0.6;

/**
 * `damage` is dealt to the gate and `heroDamage` to the hero.
 * `isCursed` enemies are human adventurers, so they move and die differently from skeletons.
 */
export const ENEMY_TYPES = Object.freeze({
  minion:     { health: 2.4, speed: 1.6,  damage: 1, heroDamage: 15, coins: 2,  score: 10,  armor: 0,   scale: 0.72, radius: 0.42 },
  rogue:      { health: 1.8, speed: 2.9,  damage: 1, heroDamage: 15, coins: 2,  score: 15,  armor: 0,   scale: 0.74, radius: 0.42 },
  warrior:    { health: 9,   speed: 1.05, damage: 3, heroDamage: 30, coins: 6,  score: 30,  armor: 0.6, scale: 0.98, radius: 0.6 },
  mage:       { health: 7,   speed: 1.2,  damage: 2, heroDamage: 15, coins: 6,  score: 40,  armor: 0,   scale: 0.9,  radius: 0.5 },
  swarm:      { health: 1,   speed: 2.5,  damage: 1, heroDamage: 10, coins: 1,  score: 5,   armor: 0,   scale: 0.5,  radius: 0.3, groupSize: 5 },
  barbarian:  { health: 7,   speed: 1.3,  damage: 2, heroDamage: 30, coins: 6,  score: 40,  armor: 0,   scale: 0.92, radius: 0.55, isCursed: true },
  ranger:     { health: 5,   speed: 1.3,  damage: 3, heroDamage: 15, coins: 6,  score: 45,  armor: 0,   scale: 0.86, radius: 0.45, isCursed: true },
  cursedMage: { health: 7,   speed: 1.1,  damage: 2, heroDamage: 15, coins: 6,  score: 50,  armor: 0,   scale: 0.86, radius: 0.5, isCursed: true },
  clone:      { health: 9,   speed: 3.2,  damage: 2, heroDamage: 25, coins: 8,  score: 60,  armor: 0,   scale: 0.86, radius: 0.45, isCursed: true },
  boneKing:   { health: 60,  speed: 0.75, damage: 8, heroDamage: 50, score: 250, armor: 0.8, scale: 1.75, radius: 1.05, isBoss: true },
  knight:     { health: 75,  speed: 0.7,  damage: 9, heroDamage: 50, score: 300, armor: 0.8, scale: 1.75, radius: 1.05, isBoss: true, isCursed: true },
});

/** Giants are normal enemies with these multipliers. */
export const GIANT = Object.freeze({
  TYPES: Object.freeze(['minion', 'rogue', 'warrior', 'barbarian']),
  HEALTH: 3,
  SPEED: 0.65,
  DAMAGE: 2,
  REWARD: 3,
  SCALE: 1.45,
});

/** Special rules of the cursed adventurers. */
export const ABILITIES = Object.freeze({
  RAGE_HEALTH_SHARE: 0.5,
  RAGE_SPEED: 1.8,
  BOW_RANGE: 8,
  /** Distance to the gate at which rangers stop. Inside the reach of the towers, but not of a hero behind the fence. */
  BOW_GATE_RANGE: 7.5,
  BOW_COOLDOWN: 2.6,
  BOW_SECONDS: 1,
  HEAL_RADIUS: 3.5,
  HEAL_SHARE: 0.18,
  HEAL_COOLDOWN: 3.5,
  HEAL_SECONDS: 1,
});

export const ENEMY_ARROW = Object.freeze({ SPEED: 9, HIT_RADIUS: 0.55, LIFETIME: 1.5 });

export const ENEMY = Object.freeze({
  MAX_ON_SCREEN: 25,
  /** Health multiplier per wave, and the stronger one used between the two STEEP waves. */
  HEALTH_GROWTH: 1.13,
  STEEP_HEALTH_GROWTH: 1.17,
  STEEP_FROM_WAVE: 10,
  STEEP_TO_WAVE: 20,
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

/**
 * When each enemy first appears and how fast its number grows:
 * count = base + (wave - first) * perWave, rounded down.
 */
export const SPAWN_PLAN = Object.freeze({
  minion:     { first: 1,  base: 7, perWave: 1 },
  rogue:      { first: 3,  base: 2, perWave: 0.4 },
  warrior:    { first: 4,  base: 1, perWave: 0.2 },
  barbarian:  { first: 6,  base: 1, perWave: 0.2 },
  mage:       { first: 8,  base: 1, perWave: 0.2 },
  swarm:      { first: 11, base: 1, perWave: 0.2 },
  ranger:     { first: 12, base: 1, perWave: 0.2 },
  cursedMage: { first: 14, base: 1, perWave: 0.15 },
  clone:      { first: 16, base: 1, perWave: 0.15 },
  giant:      { first: 18, base: 1, perWave: 0.34 },
});

/** Bosses of waves 10, 20 and 30. Later boss waves repeat the last group. */
export const BOSS_PLAN = Object.freeze([['boneKing'], ['knight'], ['boneKing', 'knight']]);
/** Coins for the whole boss group of waves 10, 20 and 30, and the raise for each later one. */
export const BOSS_REWARDS = Object.freeze([150, 300, 500]);
export const BOSS_REWARD_STEP = 200;

export const WAVE = Object.freeze({
  FIRST_DELAY: 2,
  PAUSE: 4,
  /** Extra time to spend the reward. */
  PAUSE_AFTER_BOSS: 8,
  SCORE_BONUS: 50,
  PERK_EVERY: 5,
  /** Time to read "wave cleared" before the upgrade dialog opens. */
  PERK_DELAY: 1.5,
  PERK_DELAY_AFTER_BOSS: 3.5,
  BOSS_EVERY: 10,
  MIN_SPAWN_INTERVAL: 0.38,
  BASE_SPAWN_INTERVAL: 1.1,
  SPAWN_INTERVAL_STEP: 0.07,
});

/** Shop pads. `growth` multiplies the price after each purchase. */
export const SHOP_PADS = Object.freeze([
  { id: 'towerLeft',  x: -3.45, z: 3.5, cost: 20, growth: 1.35, maxLevel: Infinity },
  { id: 'towerRight', x: 3.45,  z: 3.5, cost: 20, growth: 1.35, maxLevel: Infinity },
  { id: 'damage',     x: -3.45, z: 6.7, cost: 12, growth: 1.55, maxLevel: 12 },
  { id: 'fireRate',   x: -1.15, z: 6.7, cost: 12, growth: 1.6,  maxLevel: 8 },
  { id: 'range',      x: 1.15,  z: 6.7, cost: 18, growth: 1.5,  maxLevel: 5 },
  { id: 'gate',       x: 3.45,  z: 6.7, cost: 10, growth: 1.3,  maxLevel: Infinity },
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
  /** Added to the range of both towers. The hero always reaches the same. */
  RANGE_PER_LEVEL: 1,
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
  BOSS_MESHES: 32,
  BOSS_SPREAD: 3,
  /** Lets the player see the boss reward on the ground before it flies away. */
  BOSS_COLLECT_DELAY: 1.6,
  FLY_SPEED: 15,
  LAND_SECONDS: 0.4,
});

export const STORAGE_KEYS = Object.freeze({
  BEST_SCORE: 'holdTheFence.bestScore',
  LANGUAGE: 'holdTheFence.language',
  SOUND: 'holdTheFence.sound',
  TUTORIAL_DONE: 'holdTheFence.tutorialDone',
});
