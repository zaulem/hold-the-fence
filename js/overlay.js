import * as THREE from 'three';
import { HERO } from './config.js';

const DAMAGE_SECONDS = 0.8;
/** Hits on one enemy within this time share a number, so late waves stay readable. */
const MERGE_SECONDS = 0.3;
const DAMAGE_RISE_PIXELS = 34;
const DAMAGE_SPREAD_PIXELS = 34;
const TEXT_SECONDS = 2;
const TEXT_RISE_PIXELS = 26;
const SCREEN_MARGIN = 8;
const GATE_SHAKE_SECONDS = 0.25;
const GATE_LABEL_HEIGHT = 1.7;
const GATE_LABEL_Z = 0.2;
const HERO_LABEL_HEIGHT = 2.35;
/** Pixels between the centers of the gate bar and the hero bar below which they would overlap. */
const BARS_MIN_X = 112;
const BARS_MIN_Y = 28;
const GATE_LIFT_SPEED = 12;
const ENEMY_LABEL_HEIGHT = 2.3;

const getElement = (id) => document.getElementById(id);

function getHealthLevel(share) {
  if (share > 0.6) return 'high';
  return share > 0.3 ? 'medium' : 'low';
}

/** HTML labels that follow 3D objects: gate bar, hero bar and damage numbers. */
export class WorldOverlay {
  constructor(game) {
    this.game = game;
    this.root = getElement('world-overlay');
    this.gateBar = getElement('gate-bar');
    this.gateFill = getElement('gate-fill');
    this.gateText = getElement('gate-text');
    this.heroBar = getElement('hero-bar');
    this.heroFill = getElement('hero-fill');
    this.damageLayer = getElement('damage-layer');
    this.damageNumbers = [];
    this.nodePool = [];
    this.floatingTexts = [];
    this.shakeTime = 0;
    /** Pixels the gate bar moves up to leave room for the hero bar. */
    this.gateLift = 0;
    this.position = new THREE.Vector3();
  }

  setVisible(isVisible) {
    this.root.hidden = !isVisible;
  }

  shakeGate() {
    this.shakeTime = GATE_SHAKE_SECONDS;
  }

  showDamage(enemy, amount, { isCritical, isFromTower }) {
    let number = this.damageNumbers.find((item) => (
      item.enemy === enemy && item.isFromTower === isFromTower && item.age < MERGE_SECONDS
    ));
    if (!number) {
      const node = this.nodePool.pop() ?? document.createElement('b');
      node.className = isFromTower ? 'damage-number from-tower' : 'damage-number';
      this.damageLayer.append(node);
      number = { enemy, node, isFromTower, total: 0, offsetX: (Math.random() - 0.5) * DAMAGE_SPREAD_PIXELS };
      this.damageNumbers.push(number);
    }
    number.total += amount;
    number.age = 0;
    number.node.textContent = number.total < 10 ? Number(number.total.toFixed(1)) : Math.round(number.total);
    if (isCritical) number.node.classList.add('critical');
  }

  /** Short message over a 3D position, such as a tower that was just upgraded. */
  showText(x, y, z, text, className = '') {
    const node = document.createElement('b');
    node.className = `floating-text ${className}`;
    node.textContent = text;
    this.damageLayer.append(node);
    this.floatingTexts.push({ x, y, z, node, age: 0, halfWidth: node.offsetWidth / 2 });
  }

  updateTexts(deltaSeconds) {
    this.floatingTexts = this.floatingTexts.filter((item) => {
      item.age += deltaSeconds;
      if (item.age > TEXT_SECONDS) {
        item.node.remove();
        return false;
      }
      const rise = -(item.age / TEXT_SECONDS) * TEXT_RISE_PIXELS;
      this.place(item.node, item.x, item.y, item.z, 0, rise, item.halfWidth + SCREEN_MARGIN);
      item.node.style.opacity = Math.min(1, (TEXT_SECONDS - item.age) * 3);
      return true;
    });
  }

  update(deltaSeconds) {
    this.updateTexts(deltaSeconds);
    this.updateGate(deltaSeconds);
    this.updateHero();
    this.updateDamage(deltaSeconds);
  }

  updateGate(deltaSeconds) {
    const { health, maxHealth } = this.game.gate;
    const share = Math.max(0, health / maxHealth);
    this.shakeTime = Math.max(0, this.shakeTime - deltaSeconds);
    const shake = Math.sin(this.shakeTime * 90) * 5;
    this.gateLift += (this.getGateLift() - this.gateLift) * Math.min(1, deltaSeconds * GATE_LIFT_SPEED);
    this.place(this.gateBar, 0, GATE_LABEL_HEIGHT, GATE_LABEL_Z, shake, -this.gateLift);
    this.gateFill.style.width = `${share * 100}%`;
    this.gateFill.dataset.level = getHealthLevel(share);
    this.gateText.textContent = `${Math.max(0, Math.ceil(health))}/${maxHealth}`;
  }

  getGateLift() {
    const { hero } = this.game;
    if (hero.isDown) return 0;
    const gate = this.toScreen(0, GATE_LABEL_HEIGHT, GATE_LABEL_Z);
    const heroBar = this.toScreen(hero.x, HERO_LABEL_HEIGHT, hero.z);
    const offsetY = gate.top - heroBar.top;
    const isOverlapping = Math.abs(gate.left - heroBar.left) < BARS_MIN_X && Math.abs(offsetY) < BARS_MIN_Y;
    return isOverlapping ? offsetY + BARS_MIN_Y : 0;
  }

  updateHero() {
    const { hero } = this.game;
    const share = Math.max(0, hero.health / HERO.MAX_HEALTH);
    this.heroBar.hidden = hero.isDown;
    this.place(this.heroBar, hero.x, HERO_LABEL_HEIGHT, hero.z);
    this.heroFill.style.width = `${share * 100}%`;
    this.heroFill.dataset.level = getHealthLevel(share);
  }

  updateDamage(deltaSeconds) {
    this.damageNumbers = this.damageNumbers.filter((number) => {
      const { enemy, node } = number;
      number.age += deltaSeconds;
      if (number.age > DAMAGE_SECONDS) {
        node.remove();
        this.nodePool.push(node);
        return false;
      }
      const height = ENEMY_LABEL_HEIGHT * enemy.stats.scale;
      this.place(node, enemy.x, height, enemy.z, number.offsetX, -10 - number.age * DAMAGE_RISE_PIXELS);
      node.style.opacity = Math.min(1, (DAMAGE_SECONDS - number.age) * 3);
      return true;
    });
  }

  /** Pixel position of a point of the 3D scene. */
  toScreen(x, y, z) {
    const { x: screenX, y: screenY } = this.position.set(x, y, z).project(this.game.stage.camera);
    return { left: ((screenX + 1) / 2) * window.innerWidth, top: ((1 - screenY) / 2) * window.innerHeight };
  }

  /**
   * Moves an HTML element over a 3D position, plus an offset in pixels.
   * `margin` keeps its center that far from the sides, so long texts are not cut.
   */
  place(element, x, y, z, offsetX = 0, offsetY = 0, margin = null) {
    const point = this.toScreen(x, y, z);
    let left = point.left + offsetX;
    if (margin !== null) left = THREE.MathUtils.clamp(left, margin, window.innerWidth - margin);
    const top = point.top + offsetY;
    element.style.transform = `translate(${left}px, ${top}px) translate(-50%, -50%)`;
  }

  clear() {
    [...this.damageNumbers, ...this.floatingTexts].forEach(({ node }) => node.remove());
    this.damageNumbers = [];
    this.floatingTexts = [];
  }
}
