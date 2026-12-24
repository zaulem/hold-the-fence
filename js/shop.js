import * as THREE from 'three';
import { GATE, SHOP, SHOP_PADS } from './config.js';
import { playSound } from './audio.js';
import { onLanguageChange, translate } from './i18n.js';

const TEXTURE_SIZE = 256;
const FONT = '"Fira Sans", sans-serif';
const COLORS = { background: '#2b2233', progress: '#a8323a', complete: '#3f6b3a', border: '#fff6df', coin: '#ffc83d' };

/** Floor tiles where the hero stands to buy upgrades. */
export class Shop {
  constructor(game) {
    this.game = game;
    this.payCooldown = 0;
    this.pads = SHOP_PADS.map((config) => ({ ...config, level: 0, paid: 0, standTime: 0, ...this.createTile(config) }));
    onLanguageChange(() => this.drawAll());
    // The canvas text needs the web font, which may arrive after the first draw.
    document.fonts.load(`900 40px ${FONT}`).then(() => this.drawAll());
  }

  createTile({ x, z }) {
    const canvas = document.createElement('canvas');
    canvas.width = TEXTURE_SIZE;
    canvas.height = TEXTURE_SIZE;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const geometry = new THREE.PlaneGeometry(SHOP.PAD_SIZE, SHOP.PAD_SIZE);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.09, z);
    this.game.stage.scene.add(mesh);
    return { mesh, texture, context: canvas.getContext('2d') };
  }

  getLevel(id) {
    return this.pads.find((pad) => pad.id === id).level;
  }

  getPrice(pad) {
    return Math.round(pad.cost * pad.growth ** pad.level);
  }

  canBuy(pad) {
    if (pad.level >= pad.maxLevel || this.game.hero.coins <= 0) return false;
    return pad.id !== 'repair' || this.game.gate.health < this.game.gate.maxHealth;
  }

  update(deltaSeconds) {
    this.payCooldown -= deltaSeconds;
    const { hero } = this.game;
    const halfSize = SHOP.PAD_SIZE / 2;
    for (const pad of this.pads) {
      const isStanding = Math.abs(hero.x - pad.x) < halfSize && Math.abs(hero.z - pad.z) < halfSize;
      pad.standTime = isStanding ? pad.standTime + deltaSeconds : 0;
      pad.mesh.scale.setScalar(isStanding ? 1.06 : 1);
      const isReady = pad.standTime > SHOP.STAND_SECONDS && this.payCooldown <= 0;
      if (isReady && this.canBuy(pad)) this.payCoin(pad);
    }
  }

  payCoin(pad) {
    const { coins, hero } = this.game;
    this.payCooldown = SHOP.SECONDS_PER_COIN;
    hero.coins -= 1;
    pad.paid += 1;
    coins.payTo(pad.x, pad.z);
    playSound('pay');
    if (pad.paid >= this.getPrice(pad)) this.completePurchase(pad);
    this.draw(pad);
  }

  completePurchase(pad) {
    const { gate, particles, towers } = this.game;
    pad.paid = 0;
    pad.level += 1;
    // Gives time to step off before paying for the next level.
    pad.standTime = -SHOP.STAND_SECONDS;
    if (pad.id === 'repair') {
      gate.maxHealth += GATE.REPAIR_MAX_BONUS;
      this.game.healGate(GATE.REPAIR_AMOUNT);
    } else if (pad.id.startsWith('tower')) {
      towers.setLevel(pad.id, pad.level);
    }
    particles.burst(pad.x, 0.5, pad.z, 'gold', 14);
    playSound('upgrade');
  }

  drawAll() {
    this.pads.forEach((pad) => this.draw(pad));
  }

  draw(pad) {
    const { context: ctx, texture } = pad;
    const isMaxed = pad.level >= pad.maxLevel;
    const price = this.getPrice(pad);
    const fillHeight = 240 * (isMaxed ? 1 : pad.paid / price);
    const center = TEXTURE_SIZE / 2;

    ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 240, 20);
    ctx.clip();
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(8, 8, 240, 240);
    ctx.fillStyle = isMaxed ? COLORS.complete : COLORS.progress;
    ctx.fillRect(8, 248 - fillHeight, 240, fillHeight);
    ctx.restore();
    ctx.lineWidth = 8;
    ctx.strokeStyle = COLORS.border;
    ctx.beginPath();
    ctx.roundRect(12, 12, 232, 232, 18);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.border;
    ctx.font = `900 50px ${FONT}`;
    ctx.fillText(translate(`pads.${pad.id}`), center, 78);
    if (isMaxed) {
      ctx.font = `900 64px ${FONT}`;
      ctx.fillText(translate('max'), center, 160);
    } else {
      const label = String(price - pad.paid);
      ctx.font = `900 76px ${FONT}`;
      const totalWidth = ctx.measureText(label).width + 60;
      ctx.fillText(label, center + 30, 168);
      ctx.fillStyle = COLORS.coin;
      ctx.beginPath();
      ctx.arc(center - totalWidth / 2 + 24, 142, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.border;
    }
    ctx.font = `800 36px ${FONT}`;
    ctx.fillText(translate('level', { level: pad.level }), center, 222);
    texture.needsUpdate = true;
  }

  reset() {
    this.pads.forEach((pad) => Object.assign(pad, { level: 0, paid: 0, standTime: 0 }));
    this.drawAll();
  }
}
