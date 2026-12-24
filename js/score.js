import { STORAGE_KEYS } from './config.js';
import { readStorage, writeStorage } from './storage.js';

/** Keeps the points of the current run and the best score on this device. */
export class ScoreBoard {
  constructor() {
    this.best = Number(readStorage(STORAGE_KEYS.BEST_SCORE)) || 0;
    this.reset();
  }

  reset() {
    this.current = 0;
    this.kills = 0;
  }

  addKill(points) {
    this.kills += 1;
    this.current += points;
  }

  addBonus(points) {
    this.current += points;
  }

  /** Saves the run. Returns true when it beats the previous best score. */
  finishRun() {
    if (this.current <= this.best) return false;
    this.best = this.current;
    writeStorage(STORAGE_KEYS.BEST_SCORE, String(this.best));
    return true;
  }
}
