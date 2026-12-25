import * as THREE from 'three';
import { GATE, SHOP, SHOP_PADS } from './config.js';
import { playSound } from './audio.js';
import { onLanguageChange, translate } from './i18n.js';

const TEXTURE_SIZE = 256;
const MAX_NAME_WIDTH = 216;
const FONT = '"Fira Sans", sans-serif';
const COLORS = { background: '#2b2233', progress: '#a8323a', complete: '#3f6b3a', border: '#fff6df', coin: '#ffc83d' };

/** Floor tiles where the hero stands to buy upgrades. */
export class Shop {
  constructor(game) {
    this.game = game;
    /** Pad under the hero, or null. */
    this.activePad = null;
    this.pads = SHOP_PADS.map((config) => ({ ...config, level: 0, paid: 0, standTime: 0, payCredit: 0, ...this.createTile(config) }));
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
    return pad.level < pad.maxLevel && this.game.hero.coins > 0;
  }

  /** What the next level of a pad changes, as numbers ready to be shown. */
  getChanges({ id, level }) {
    const { gate, hero, towers } = this.game;
    const next = level + 1;
    const compare = (label, from, to, decimals = 1) => ({
      label, from: from === null ? null : from.toFixed(decimals), to: to.toFixed(decimals),
    });
    switch (id) {
      case 'damage':
        return [compare('damage', hero.getDamage(level), hero.getDamage(next))];
      case 'fireRate':
        return [compare('fireRate', hero.getShotsPerSecond(level), hero.getShotsPerSecond(next))];
      case 'range':
        return [compare('towerRange', towers.getRange(level), towers.getRange(next))];
      case 'gate':
        return [compare('gateHealth', gate.maxHealth, gate.maxHealth + GATE.HEALTH_PER_LEVEL, 0)];
      default: {
        const tower = towers.find(id);
        const current = level > 0 ? towers.getStats(tower, level) : { damage: null, shotsPerSecond: null };
        const upgraded = towers.getStats(tower, next);
        return [
          compare('damage', current.damage, upgraded.damage),
          compare('fireRate', current.shotsPerSecond, upgraded.shotsPerSecond, 2),
        ];
      }
    }
  }

  /** Name of a pad. Towers take the name of their specialization. */
  getLabelKey({ id }) {
    const specialization = this.game.towers.find(id)?.specialization;
    return specialization ? `pads.${specialization}` : `pads.${id}`;
  }

  getDescriptionKey({ id }) {
    const tower = this.game.towers.find(id);
    return tower ? `tiles.${tower.specialization ?? 'tower'}` : `tiles.${id}`;
  }

  update(deltaSeconds) {
    const { hero } = this.game;
    const halfSize = SHOP.PAD_SIZE / 2;
    this.activePad = null;
    for (const pad of this.pads) {
      const isStanding = !hero.isDown && Math.abs(hero.x - pad.x) < halfSize && Math.abs(hero.z - pad.z) < halfSize;
      pad.standTime = isStanding ? pad.standTime + deltaSeconds : 0;
      pad.mesh.scale.setScalar(isStanding ? 1.06 : 1);
      if (isStanding) this.activePad = pad;
      this.pay(pad, deltaSeconds);
    }
  }

  /** Paying speeds up while the hero stays on the pad, and starts over after each purchase. */
  pay(pad, deltaSeconds) {
    const payTime = pad.standTime - SHOP.STAND_SECONDS;
    if (payTime <= 0 || !this.canBuy(pad)) {
      pad.payCredit = 0;
      return;
    }
    pad.payCredit += (SHOP.PAY_START_RATE + SHOP.PAY_ACCELERATION * payTime) * deltaSeconds;
    const coinCount = Math.min(Math.floor(pad.payCredit), this.game.hero.coins, this.getPrice(pad) - pad.paid);
    if (coinCount > 0) this.payCoins(pad, coinCount);
  }

  payCoins(pad, count) {
    const { coins, hero } = this.game;
    pad.payCredit -= count;
    hero.coins -= count;
    pad.paid += count;
    // One flying coin per frame is enough, whatever the amount.
    coins.payTo(pad.x, pad.z);
    playSound('pay');
    if (pad.paid >= this.getPrice(pad)) this.completePurchase(pad);
    this.draw(pad);
  }

  completePurchase(pad) {
    const { gate, particles, towers } = this.game;
    const [mainChange] = this.getChanges(pad);
    pad.paid = 0;
    pad.level += 1;
    // Gives time to step off before paying for the next level.
    pad.standTime = -SHOP.STAND_SECONDS;
    pad.payCredit = 0;
    if (pad.id === 'gate') {
      gate.maxHealth += GATE.HEALTH_PER_LEVEL;
      this.game.healGate(Math.max(GATE.REPAIR_MINIMUM, gate.maxHealth * GATE.REPAIR_SHARE));
    } else if (pad.id.startsWith('tower')) {
      towers.setLevel(pad.id, pad.level);
    }
    particles.burst(pad.x, 0.5, pad.z, 'gold', 14);
    playSound('upgrade');
    this.game.onPurchase(pad, mainChange);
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
    this.drawName(ctx, translate(this.getLabelKey(pad)));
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

  /** Names that do not fit in one line take two smaller ones. */
  drawName(ctx, name) {
    const center = TEXTURE_SIZE / 2;
    ctx.font = `900 50px ${FONT}`;
    if (ctx.measureText(name).width <= MAX_NAME_WIDTH) {
      ctx.fillText(name, center, 78);
      return;
    }
    ctx.font = `900 46px ${FONT}`;
    name.split(' ').forEach((word, index) => ctx.fillText(word, center, 54 + index * 41));
  }

  reset() {
    this.activePad = null;
    this.pads.forEach((pad) => Object.assign(pad, { level: 0, paid: 0, standTime: 0, payCredit: 0 }));
    this.drawAll();
  }
}
