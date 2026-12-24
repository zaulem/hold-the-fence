import * as THREE from 'three';
import { PERKS, TOWER } from './config.js';
import { createProp } from './models.js';

const PLATFORM_HEIGHT = 1.95;
const BOW_HEIGHT = 2.45;
const SCALE_PER_LEVEL = 0.07;

/** The two buildable crossbow towers. */
export class TowerManager {
  constructor(game) {
    this.game = game;
    this.towers = Object.entries(TOWER.POSITIONS).map(([id, [x, z]]) => ({
      id, x, z, level: 0, cooldown: 0, ...this.build(x, z),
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
    const bow = createProp('crossbow');
    bow.position.y = BOW_HEIGHT;
    bow.rotation.y = Math.PI;
    group.add(bow);
    group.visible = false;
    stage.scene.add(group);
    return { group, bow };
  }

  get hasTowers() {
    return this.towers.some(({ level }) => level > 0);
  }

  setLevel(id, level) {
    const tower = this.towers.find((candidate) => candidate.id === id);
    tower.level = level;
    tower.group.visible = level > 0;
    tower.group.scale.setScalar(1 + Math.max(0, level - 1) * SCALE_PER_LEVEL);
    this.game.stage.refreshShadows();
  }

  update(deltaSeconds) {
    for (const tower of this.towers) if (tower.level > 0) this.updateTower(tower, deltaSeconds);
  }

  updateTower(tower, deltaSeconds) {
    const { enemies, perks, projectiles } = this.game;
    tower.cooldown -= deltaSeconds;
    const target = enemies.findNearest(tower.x, tower.z, TOWER.RANGE);
    if (!target) return;
    tower.bow.rotation.y = Math.atan2(target.x - tower.x, target.z - tower.z);
    if (tower.cooldown > 0) return;
    const levelBonus = tower.level - 1;
    const perkBonus = 1 + PERKS.towerSpeed.speed * perks.getLevel('towerSpeed');
    tower.cooldown = 1 / (TOWER.SHOTS_PER_SECOND * (1 + TOWER.SPEED_PER_LEVEL * levelBonus) * perkBonus);
    projectiles.fire({
      x: tower.x,
      y: BOW_HEIGHT * tower.group.scale.y,
      z: tower.z,
      target,
      damage: TOWER.DAMAGE * (1 + TOWER.DAMAGE_PER_LEVEL * levelBonus),
    });
  }

  reset() {
    this.towers.forEach(({ id }) => this.setLevel(id, 0));
  }
}
