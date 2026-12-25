import * as THREE from 'three';
import { PERKS, SHOP, TOWER, TOWER_SPECIALIZATIONS } from './config.js';
import { createProp } from './models.js';

const PLATFORM_HEIGHT = 1.95;
const WEAPON_HEIGHT = 2.45;
const SCALE_PER_LEVEL = 0.05;
const MAX_SCALE = 1.35;

const BASIC = Object.freeze({ damage: 1, speed: 1, ignoresArmor: false, splashRadius: 0 });

/** Weapon model, size, height and projectile of each kind of tower. */
const WEAPONS = {
  basic: { model: 'crossbow', scale: 1, y: WEAPON_HEIGHT, projectile: 'arrow' },
  heavy: { model: 'crossbow', scale: 1.55, y: WEAPON_HEIGHT + 0.1, projectile: 'heavy' },
  arcane: { model: 'magic-staff', scale: 1.15, y: WEAPON_HEIGHT + 0.55, projectile: 'orb' },
};

/** The two buildable towers. At level 5 each one picks a specialization. */
export class TowerManager {
  constructor(game) {
    this.game = game;
    this.towers = Object.entries(TOWER.POSITIONS).map(([id, [x, z]]) => ({
      id, x, z, level: 0, specialization: null, cooldown: 0, ...this.build(x, z),
    }));
  }

  build(x, z) {
    const { stage } = this.game;
    const { wood, woodDark, stone } = stage.materials;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    for (const sideX of [-0.5, 0.5]) {
      for (const sideZ of [-0.42, 0.42]) {
        stage.addMesh(group, new THREE.BoxGeometry(0.18, PLATFORM_HEIGHT, 0.18), woodDark, sideX, PLATFORM_HEIGHT / 2, sideZ);
      }
    }
    stage.addMesh(group, new THREE.BoxGeometry(1.3, 0.5, 1.15), stone, 0, 0.25, 0);
    stage.addMesh(group, new THREE.BoxGeometry(1.5, 0.18, 1.35), wood, 0, PLATFORM_HEIGHT, 0);
    for (const [railX, railZ, width, depth] of [[0, -0.62, 1.5, 0.1], [0, 0.62, 1.5, 0.1], [-0.7, 0, 0.1, 1.3], [0.7, 0, 0.1, 1.3]]) {
      stage.addMesh(group, new THREE.BoxGeometry(width, 0.28, depth), woodDark, railX, PLATFORM_HEIGHT + 0.22, railZ);
    }
    const weapons = Object.fromEntries(Object.entries(WEAPONS).map(([kind, { model, scale, y }]) => {
      const weapon = createProp(model);
      weapon.scale.setScalar(scale);
      weapon.position.y = y;
      weapon.rotation.y = Math.PI;
      weapon.visible = false;
      group.add(weapon);
      return [kind, weapon];
    }));
    group.visible = false;
    stage.scene.add(group);
    return { group, weapons };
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

  refreshModel({ group, weapons, level, specialization }) {
    group.visible = level > 0;
    group.scale.setScalar(Math.min(MAX_SCALE, 1 + Math.max(0, level - 1) * SCALE_PER_LEVEL));
    for (const [kind, weapon] of Object.entries(weapons)) weapon.visible = kind === (specialization ?? 'basic');
    this.game.stage.refreshShadows();
  }

  update(deltaSeconds) {
    this.built.forEach((tower) => this.updateTower(tower, deltaSeconds));
  }

  updateTower(tower, deltaSeconds) {
    const { enemies, projectiles } = this.game;
    tower.cooldown -= deltaSeconds;
    const target = enemies.findNearest(tower.x, tower.z, this.range);
    if (!target) return;
    const kind = tower.specialization ?? 'basic';
    tower.weapons[kind].rotation.y = Math.atan2(target.x - tower.x, target.z - tower.z);
    if (tower.cooldown > 0) return;
    const { damage, shotsPerSecond } = this.getStats(tower, tower.level);
    const { ignoresArmor, splashRadius } = TOWER_SPECIALIZATIONS[kind] ?? BASIC;
    tower.cooldown = 1 / shotsPerSecond;
    projectiles.fire({
      x: tower.x,
      y: WEAPONS[kind].y * tower.group.scale.y,
      z: tower.z,
      target,
      kind: WEAPONS[kind].projectile,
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
