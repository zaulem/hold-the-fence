import { PERKS, SHOP, TOWER, TOWER_SPECIALIZATIONS } from './config.js';
import { TowerModel } from './tower-models.js';

const SCALE_PER_LEVEL = 0.05;
const MAX_SCALE = 1.35;

const BASIC = Object.freeze({ damage: 1, speed: 1, ignoresArmor: false, splashRadius: 0 });
const PROJECTILES = Object.freeze({ basic: 'arrow', heavy: 'heavy', arcane: 'orb' });

/** The two buildable towers. At level 5 each one picks a specialization. */
export class TowerManager {
  constructor(game) {
    this.game = game;
    this.towers = Object.entries(TOWER.POSITIONS).map(([id, [x, z]]) => ({
      id, x, z, level: 0, specialization: null, cooldown: 0, model: new TowerModel(game.stage, x, z),
    }));
  }

  get built() {
    return this.towers.filter(({ level }) => level > 0);
  }

  get hasTowers() {
    return this.built.length > 0;
  }

  get range() {
    return this.getRange(this.game.shop.getLevel('range'));
  }

  getRange(level) {
    return TOWER.RANGE + SHOP.RANGE_PER_LEVEL * level;
  }

  find(id) {
    return this.towers.find((tower) => tower.id === id);
  }

  /** Damage and speed a tower has, or would have, at a level. */
  getStats({ specialization }, level) {
    const { damage, speed } = TOWER_SPECIALIZATIONS[specialization] ?? BASIC;
    const levelSpeed = Math.min(TOWER.MAX_LEVEL_SPEED, 1 + TOWER.SPEED_PER_LEVEL * (level - 1));
    const perkSpeed = 1 + PERKS.towerSpeed.speed * this.game.perks.getLevel('towerSpeed');
    return {
      damage: TOWER.DAMAGE * TOWER.DAMAGE_GROWTH ** (level - 1) * damage,
      shotsPerSecond: TOWER.SHOTS_PER_SECOND * levelSpeed * perkSpeed * speed,
    };
  }

  canSpecialize(id) {
    const { level, specialization } = this.find(id);
    return level >= TOWER.SPECIALIZATION_LEVEL && !specialization;
  }

  setLevel(id, level) {
    const tower = this.find(id);
    tower.level = level;
    this.refreshModel(tower);
  }

  specialize(id, specialization) {
    const tower = this.find(id);
    tower.specialization = specialization;
    this.refreshModel(tower);
  }

  refreshModel({ model, level, specialization }) {
    model.group.visible = level > 0;
    model.show(specialization ?? 'basic', Math.min(MAX_SCALE, 1 + Math.max(0, level - 1) * SCALE_PER_LEVEL));
    this.game.stage.refreshShadows();
  }

  update(deltaSeconds) {
    this.built.forEach((tower) => this.updateTower(tower, deltaSeconds));
  }

  updateTower(tower, deltaSeconds) {
    const { enemies, projectiles } = this.game;
    tower.cooldown -= deltaSeconds;
    tower.model.update(deltaSeconds);
    const target = enemies.findNearest(tower.x, tower.z, this.range);
    if (!target) return;
    const kind = tower.specialization ?? 'basic';
    tower.model.aim(Math.atan2(target.x - tower.x, target.z - tower.z));
    if (tower.cooldown > 0) return;
    const { damage, shotsPerSecond } = this.getStats(tower, tower.level);
    const { ignoresArmor, splashRadius } = TOWER_SPECIALIZATIONS[kind] ?? BASIC;
    tower.cooldown = 1 / shotsPerSecond;
    tower.model.playShot();
    projectiles.fire({
      x: tower.x,
      y: tower.model.muzzleHeight,
      z: tower.z,
      target,
      kind: PROJECTILES[kind],
      damage,
      ignoresArmor,
      splashRadius,
      isFromTower: true,
    });
  }

  reset() {
    for (const tower of this.towers) {
      tower.specialization = null;
      this.setLevel(tower.id, 0);
    }
  }
}
