import { PROJECTILE } from './config.js';
import { createProp } from './models.js';

const ARROW_SCALE = 1.25;
const HIT_HEIGHT = 0.9;

/** Homing arrows shot by the hero and the towers. */
export class ProjectileManager {
  constructor(game) {
    this.game = game;
    this.arrows = [];
    this.pool = [];
  }

  /**
   * @param {{ x: number, y: number, z: number, target: Object, damage: number,
   *   bounces?: number, slow?: number, isCritical?: boolean }} shot
   */
  fire({ x, y, z, target, damage, bounces = 0, slow = 0, isCritical = false }) {
    const mesh = this.pool.pop() ?? this.createMesh();
    mesh.position.set(x, y, z);
    mesh.visible = true;
    const arrow = { mesh, damage, slow, isCritical, bouncesLeft: bounces, hitEnemies: new Set() };
    this.aimAt(arrow, target);
    this.arrows.push(arrow);
  }

  createMesh() {
    const mesh = createProp('arrow');
    mesh.scale.setScalar(ARROW_SCALE);
    this.game.stage.scene.add(mesh);
    return mesh;
  }

  /** Books the damage on the target so others do not waste arrows on it. */
  aimAt(arrow, target) {
    arrow.target = target;
    arrow.bookedDamage = this.game.enemies.getDamageAfterArmor(target, arrow.damage);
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
      if (arrow.bouncesLeft <= 0) return this.remove(arrow);
      arrow.bouncesLeft -= 1;
      return this.retargetOrRemove(arrow);
    });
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
    this.pool.push(arrow.mesh);
    return false;
  }

  clear() {
    this.arrows.forEach((arrow) => this.remove(arrow));
    this.arrows = [];
  }
}
