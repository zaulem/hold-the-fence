import { BOSS_PLAN, BOSS_REWARD_STEP, BOSS_REWARDS, ENEMY_TYPES, GIANT, SPAWN_PLAN, WAVE } from './config.js';

/** How many spawns of each kind a wave has. A swarm counts as one spawn. */
export function getWaveComposition(wave) {
  return Object.fromEntries(Object.entries(SPAWN_PLAN).map(([kind, { first, base, perWave }]) => {
    const count = wave < first ? 0 : base + Math.floor((wave - first) * perWave);
    return [kind, count];
  }));
}

export function getBosses(wave) {
  if (wave === 0 || wave % WAVE.BOSS_EVERY !== 0) return [];
  const index = Math.min(wave / WAVE.BOSS_EVERY, BOSS_PLAN.length) - 1;
  return BOSS_PLAN[index];
}

/** Coins that each boss of the wave drops. */
export function getBossReward(wave) {
  const index = wave / WAVE.BOSS_EVERY - 1;
  const extraGroups = Math.max(0, index - (BOSS_REWARDS.length - 1));
  const groupReward = BOSS_REWARDS[Math.min(index, BOSS_REWARDS.length - 1)] + extraGroups * BOSS_REWARD_STEP;
  return Math.round(groupReward / getBosses(wave).length);
}

const pickRandom = (items) => items[Math.floor(Math.random() * items.length)];

function createSpawn(kind) {
  return kind === 'giant' ? { type: pickRandom(GIANT.TYPES), isGiant: true } : { type: kind };
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const other = Math.floor(Math.random() * (i + 1));
    [items[i], items[other]] = [items[other], items[i]];
  }
  return items;
}

/** Decides what spawns and when. Waves never end; they only get harder. */
export class WaveManager {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.number = 0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.isRunning = false;
    this.pauseTime = WAVE.FIRST_DELAY;
  }

  /** Number of the wave that gives the next upgrade once it is cleared. */
  get nextPerkWave() {
    return this.clearedCount - (this.clearedCount % WAVE.PERK_EVERY) + WAVE.PERK_EVERY;
  }

  get clearedCount() {
    return this.isRunning ? this.number - 1 : this.number;
  }

  get bosses() {
    return getBosses(this.number);
  }

  /** Seconds left of the longer pause that follows a boss, or 0. */
  get bossBreakSeconds() {
    return !this.isRunning && this.bosses.length > 0 ? Math.max(0, this.pauseTime) : 0;
  }

  start() {
    this.number += 1;
    this.isRunning = true;
    this.spawnCooldown = 0;
    const spawns = Object.entries(getWaveComposition(this.number))
      .flatMap(([kind, count]) => Array.from({ length: count }, () => createSpawn(kind)));
    // Bosses close the wave.
    this.spawnQueue = [...shuffle(spawns), ...this.bosses.map((type) => ({ type }))];
    this.game.onWaveStarted();
  }

  update(deltaSeconds) {
    const { enemies } = this.game;
    if (!this.isRunning) {
      this.pauseTime -= deltaSeconds;
      if (this.pauseTime <= 0) this.start();
      return;
    }
    if (this.spawnQueue.length > 0) {
      this.spawnCooldown -= deltaSeconds;
      const { groupSize = 1 } = ENEMY_TYPES[this.spawnQueue[0].type];
      if (this.spawnCooldown > 0 || !enemies.hasRoomFor(groupSize)) return;
      enemies.spawnGroup(this.spawnQueue.shift());
      const interval = WAVE.BASE_SPAWN_INTERVAL - this.number * WAVE.SPAWN_INTERVAL_STEP;
      this.spawnCooldown = Math.max(WAVE.MIN_SPAWN_INTERVAL, interval);
    } else if (enemies.alive.length === 0) {
      this.isRunning = false;
      this.pauseTime = this.bosses.length > 0 ? WAVE.PAUSE_AFTER_BOSS : WAVE.PAUSE;
      this.game.onWaveCleared();
    }
  }
}
