import { ENEMY_TYPES, WAVE } from './config.js';

const isActive = (type, wave) => wave >= ENEMY_TYPES[type].firstWave;

/** How many enemies of each type appear in a wave. */
export function getWaveComposition(wave) {
  return {
    minion: 5 + Math.ceil(wave * 1.6),
    rogue: isActive('rogue', wave) ? 1 + Math.floor(wave * 0.7) : 0,
    warrior: isActive('warrior', wave) ? Math.floor((wave - 1) / 3) : 0,
    mage: isActive('mage', wave) ? Math.floor((wave - 3) / 4) : 0,
    boss: wave % WAVE.BOSS_EVERY === 0 ? wave / WAVE.BOSS_EVERY : 0,
  };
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

  get isBossWave() {
    return this.number % WAVE.BOSS_EVERY === 0;
  }

  start() {
    this.number += 1;
    this.isRunning = true;
    this.spawnCooldown = 0;
    const { boss, ...regular } = getWaveComposition(this.number);
    const enemies = Object.entries(regular).flatMap(([type, count]) => Array(count).fill(type));
    // Bosses close the wave.
    this.spawnQueue = [...shuffle(enemies), ...Array(boss).fill('boss')];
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
      if (this.spawnCooldown > 0 || enemies.isFull) return;
      enemies.spawn(this.spawnQueue.shift());
      const interval = WAVE.BASE_SPAWN_INTERVAL - this.number * WAVE.SPAWN_INTERVAL_STEP;
      this.spawnCooldown = Math.max(WAVE.MIN_SPAWN_INTERVAL, interval);
    } else if (enemies.alive.length === 0) {
      this.isRunning = false;
      this.pauseTime = WAVE.PAUSE;
      this.game.onWaveCleared();
    }
  }
}
