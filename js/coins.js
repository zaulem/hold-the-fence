import * as THREE from 'three';
import { COIN, HERO, WORLD } from './config.js';
import { playSound } from './audio.js';

const GEOMETRY = new THREE.CylinderGeometry(0.21, 0.21, 0.09, 12);
const MATERIAL = new THREE.MeshLambertMaterial({ color: '#ffc83d', emissive: '#7a4a00' });
const PAYMENT_SECONDS = 0.22;
const HAND_HEIGHT = 1.2;

/** Coins on the ground, coins flying to the hero and coins flying to a shop pad. */
export class CoinManager {
  constructor(game) {
    this.game = game;
    this.coins = [];
    this.payments = [];
    this.isCollectingAll = false;
    this.collectDelay = 0;
  }

  createMesh(x, y, z) {
    const mesh = new THREE.Mesh(GEOMETRY, MATERIAL);
    mesh.position.set(x, y, z);
    mesh.rotation.x = Math.PI / 2;
    this.game.stage.scene.add(mesh);
    return mesh;
  }

  drop(x, z, amount, { maxMeshes = COIN.MAX_MESHES_PER_DROP, spread = 1 } = {}) {
    const meshCount = Math.min(amount, maxMeshes);
    for (let i = 0; i < meshCount; i += 1) {
      // Splits the amount evenly; the first coins carry the remainder.
      const value = Math.floor(amount / meshCount) + (i < amount % meshCount ? 1 : 0);
      const angle = Math.random() * Math.PI * 2;
      const distance = (0.3 + Math.random() * 0.8) * spread;
      this.coins.push({
        mesh: this.createMesh(x, 0.6, z),
        value,
        landX: THREE.MathUtils.clamp(x + Math.cos(angle) * distance, -WORLD.MAX_X, WORLD.MAX_X),
        landZ: THREE.MathUtils.clamp(z + Math.sin(angle) * distance, WORLD.MIN_Z, -0.7),
        age: 0,
        isCollected: false,
      });
    }
  }

  /** End of wave: whatever is still on the ground flies to the hero. */
  collectAll(delay = 0) {
    this.collectDelay = delay;
    this.isCollectingAll = true;
  }

  updateCollectAll(deltaSeconds) {
    if (!this.isCollectingAll) return;
    this.collectDelay -= deltaSeconds;
    if (this.collectDelay > 0) return;
    this.isCollectingAll = false;
    this.coins.forEach((coin) => { coin.isCollected = true; });
  }

  payTo(x, z) {
    const { hero } = this.game;
    this.payments.push({ mesh: this.createMesh(hero.x, 1.6, hero.z), x, z, age: 0 });
  }

  update(deltaSeconds) {
    this.updateCollectAll(deltaSeconds);
    this.coins = this.coins.filter((coin) => this.updateCoin(coin, deltaSeconds));
    this.payments = this.payments.filter((payment) => this.updatePayment(payment, deltaSeconds));
  }

  /** Returns false once the hero has the coin. */
  updateCoin(coin, deltaSeconds) {
    const { hero } = this.game;
    const { position, rotation } = coin.mesh;
    coin.age += deltaSeconds;
    const offsetX = hero.x - position.x;
    const offsetZ = hero.z - position.z;
    const distance = Math.hypot(offsetX, offsetZ);

    if (!coin.isCollected) {
      const landing = Math.min(1, coin.age / COIN.LAND_SECONDS);
      const blend = Math.min(1, deltaSeconds * 9);
      position.x += (coin.landX - position.x) * blend;
      position.z += (coin.landZ - position.z) * blend;
      position.y = 0.28 + Math.sin(landing * Math.PI) * 1.1;
      rotation.z += deltaSeconds * 3;
      coin.isCollected = landing === 1 && distance < HERO.PICKUP_RADIUS;
      return true;
    }

    const step = COIN.FLY_SPEED * deltaSeconds;
    if (distance > step + 0.2) {
      position.x += (offsetX / distance) * step;
      position.z += (offsetZ / distance) * step;
      position.y += (HAND_HEIGHT - position.y) * Math.min(1, deltaSeconds * 9);
      return true;
    }
    this.game.stage.scene.remove(coin.mesh);
    hero.coins += coin.value;
    playSound('coin');
    this.game.guide.onCoinCollected();
    return false;
  }

  updatePayment(payment, deltaSeconds) {
    payment.age += deltaSeconds;
    const progress = payment.age / PAYMENT_SECONDS;
    const { position } = payment.mesh;
    if (progress >= 1) {
      this.game.stage.scene.remove(payment.mesh);
      return false;
    }
    position.x += (payment.x - position.x) * progress;
    position.z += (payment.z - position.z) * progress;
    position.y = 1.6 * (1 - progress);
    return true;
  }

  clear() {
    [...this.coins, ...this.payments].forEach(({ mesh }) => this.game.stage.scene.remove(mesh));
    this.coins = [];
    this.payments = [];
    this.isCollectingAll = false;
  }
}
