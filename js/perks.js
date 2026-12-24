import { PERK_CHOICES, PERKS } from './config.js';

/** Upgrades picked between waves. Only tracks levels; each system applies its own effect. */
export class PerkCollection {
  constructor() {
    this.reset();
  }

  reset() {
    this.levels = {};
  }

  getLevel(id) {
    return this.levels[id] ?? 0;
  }

  add(id) {
    this.levels[id] = this.getLevel(id) + 1;
  }

  /** Random upgrades that are not at their maximum level yet. */
  drawChoices() {
    const available = Object.keys(PERKS).filter((id) => this.getLevel(id) < PERKS[id].maxLevel);
    const choices = [];
    while (available.length > 0 && choices.length < PERK_CHOICES) {
      const index = Math.floor(Math.random() * available.length);
      const [id] = available.splice(index, 1);
      choices.push({ id, nextLevel: this.getLevel(id) + 1 });
    }
    return choices;
  }
}
