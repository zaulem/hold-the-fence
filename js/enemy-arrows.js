import * as THREE from 'three';
import { ENEMY_ARROW } from './config.js';
import { createProp } from './models.js';

const ARROW_SCALE = 1.7;
const GATE_Z = -0.3;
const MATERIAL = new THREE.MeshBasicMaterial({ color: '#b04be0' });

/** Straight arrows shot by cursed rangers. Violet, so they stand out from the hero's arrows. */
export class EnemyArrowManager {
  constructor(game) {
    this.game = game;
    this.arrows = [];
    this.pool = [];
  }

  /** @param {{ x: number, y: number, z: number, targetX: number, targetZ: number, stats: Object }} shot */
  fire({ x, y, z, targetX, targetZ, stats }) {
    const mesh = this.pool.pop() ?? this.createMesh();
    const direction = new THREE.Vector3(targetX - x, 0, targetZ - z).normalize();
    mesh.position.set(x, y, z);
    mesh.lookAt(x + direction.x, y, z + direction.z);
    mesh.visible = true;
    // Arrows aimed at the gate stop there; the ones aimed at the hero fly over the fence.
    const isForGate = targetZ === 0;
    this.arrows.push({ mesh, direction, stats, isForGate, timeLeft: ENEMY_ARROW.LIFETIME });
  }

  createMesh() {
    const mesh = createProp('arrow');
    mesh.scale.setScalar(ARROW_SCALE);
    mesh.traverse((node) => { if (node.isMesh) node.material = MATERIAL; });
    this.game.stage.scene.add(mesh);
    return mesh;
  }

  update(deltaSeconds) {
    this.arrows = this.arrows.filter((arrow) => {
      arrow.mesh.position.addScaledVector(arrow.direction, ENEMY_ARROW.SPEED * deltaSeconds);
      arrow.timeLeft -= deltaSeconds;
      if (arrow.timeLeft > 0 && !this.hitsSomething(arrow)) return true;
      this.release(arrow);
      return false;
    });
  }

  hitsSomething({ mesh, stats, isForGate }) {
    const { x, z } = mesh.position;
    const { hero } = this.game;
    if (!hero.isDown && Math.hypot(hero.x - x, hero.z - z) < ENEMY_ARROW.HIT_RADIUS) {
      hero.takeHit({ x, z, damage: stats.heroDamage });
      return true;
    }
    if (isForGate && z > GATE_Z) {
      this.game.damageGate(stats.damage, x);
      return true;
    }
    return false;
  }

  release({ mesh }) {
    mesh.visible = false;
    this.pool.push(mesh);
  }

  clear() {
    this.arrows.forEach((arrow) => this.release(arrow));
    this.arrows = [];
  }
}
