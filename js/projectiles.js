import * as THREE from 'three';
import { PROJECTILE, SPLASH_SHARE } from './config.js';
import { createProp } from './models.js';

const ARROW_SCALE = 1.25;
const HIT_HEIGHT = 0.9;
const HEAVY_SCALE = 2.2;
const ORB_GEOMETRY = new THREE.IcosahedronGeometry(0.24, 1);
const ORB_MATERIAL = new THREE.MeshBasicMaterial({ color: '#7be0a0' });

/** How each kind of projectile looks. */
const MESH_FACTORIES = {
  arrow: () => createArrow(ARROW_SCALE),
  heavy: () => createArrow(HEAVY_SCALE),
  orb: () => new THREE.Mesh(ORB_GEOMETRY, ORB_MATERIAL),
};

function createArrow(scale) {
  const mesh = createProp('arrow');
  mesh.scale.setScalar(scale);
  return mesh;
}

/** Homing projectiles shot by the hero and the towers. */
export class ProjectileManager {
  constructor(game) {
    this.game = game;
    this.arrows = [];
    this.pools = Object.fromEntries(Object.keys(MESH_FACTORIES).map((kind) => [kind, []]));
  }

  /**
   * @param {Object} shot
   * @param {number} shot.x
   * @param {number} shot.y
   * @param {number} shot.z
   * @param {Object} shot.target Enemy to follow.
   * @param {number} shot.damage
   * @param {'arrow' | 'heavy' | 'orb'} [shot.kind]
   * @param {number} [shot.bounces] Extra enemies it jumps to.
   * @param {number} [shot.slow] Share of speed the target loses.
   * @param {number} [shot.splashRadius]
   * @param {boolean} [shot.isCritical]
   * @param {boolean} [shot.ignoresArmor]
   * @param {boolean} [shot.isFromTower]
   */
  fire({ x, y, z, target, kind = 'arrow', bounces = 0, ...effects }) {
    const mesh = this.pools[kind].pop() ?? this.createMesh(kind);
    mesh.position.set(x, y, z);
    mesh.visible = true;
    const arrow = { ...effects, kind, mesh, bouncesLeft: bounces, hitEnemies: new Set() };
    this.aimAt(arrow, target);
    this.arrows.push(arrow);
  }

  createMesh(kind) {
    const mesh = MESH_FACTORIES[kind]();
    this.game.stage.scene.add(mesh);
    return mesh;
  }

  /** Books the damage on the target so others do not waste arrows on it. */
  aimAt(arrow, target) {
    arrow.target = target;
    arrow.bookedDamage = this.game.enemies.getDamageAfterArmor(target, arrow.damage, arrow.ignoresArmor);
    target.incomingDamage += arrow.bookedDamage;
  }

  update(deltaSeconds) {
    const step = PROJECTILE.SPEED * deltaSeconds;
    this.arrows = this.arrows.filter((arrow) => {
      const { mesh, target } = arrow;
      if (target.health <= 0) return this.retargetOrRemove(arrow);

      const targetY = HIT_HEIGHT * target.stats.scale;
      const offsetX = target.x - mesh.position.x;
      const offsetY = targetY - mesh.position.y;
      const offsetZ = target.z - mesh.position.z;
      const distance = Math.hypot(offsetX, offsetY, offsetZ);
      if (distance > step) {
        mesh.lookAt(target.x, targetY, target.z);
        mesh.position.x += (offsetX / distance) * step;
        mesh.position.y += (offsetY / distance) * step;
        mesh.position.z += (offsetZ / distance) * step;
        return true;
      }

      target.incomingDamage -= arrow.bookedDamage;
      arrow.hitEnemies.add(target);
      this.game.enemies.hit(target, arrow.bookedDamage, arrow);
      if (arrow.splashRadius > 0) this.explode(arrow, target);
      if (arrow.bouncesLeft <= 0) return this.remove(arrow);
      arrow.bouncesLeft -= 1;
      return this.retargetOrRemove(arrow);
    });
  }

  explode({ splashRadius, damage, isFromTower }, target) {
    this.game.particles.burst(target.x, 0.8, target.z, 'heal', 10);
    this.game.shockwaves.start(target.x, target.z, splashRadius);
    this.game.enemies.splash(target, splashRadius, damage * SPLASH_SHARE, { isFromTower });
  }

  retargetOrRemove(arrow) {
    const { x, z } = arrow.mesh.position;
    const next = this.game.enemies.findNearest(x, z, PROJECTILE.BOUNCE_RADIUS, arrow.hitEnemies);
    if (!next) return this.remove(arrow);
    this.aimAt(arrow, next);
    return true;
  }

  /** Always returns false so it can end a filter() callback. */
  remove(arrow) {
    arrow.mesh.visible = false;
    this.pools[arrow.kind].push(arrow.mesh);
    return false;
  }

  clear() {
    this.arrows.forEach((arrow) => this.remove(arrow));
    this.arrows = [];
  }
}
