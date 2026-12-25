import * as THREE from 'three';
import { HERO, PERKS, SHOP, WORLD } from './config.js';
import { playSound } from './audio.js';
import { Character, filterClip, getClip } from './models.js';

const HERO_SCALE = 0.86;
const TURN_SPEED = 14;
const MOVE_THRESHOLD = 0.1;
const LEG_BONES = /^(root|hips|upperleg|lowerleg|foot|toes)/;
const MUZZLE_HEIGHT = 0.95;
const MAX_SHOOT_ANIMATION_SECONDS = 0.5;

/** The crossbow hero. Legs and arms use separate animations, so it can run and shoot. */
export class Hero {
  constructor(game) {
    this.game = game;
    this.character = new Character('hero', HERO_SCALE);
    this.root = this.character.root;
    game.stage.scene.add(this.root);
    this.setUpAnimations();
    this.reset();
  }

  setUpAnimations() {
    const { mixer } = this.character;
    const isLeg = (bone) => LEG_BONES.test(bone);
    const isUpperBody = (bone) => !LEG_BONES.test(bone);
    this.idleLegs = mixer.clipAction(filterClip('Idle_A', isLeg)).play();
    this.runLegs = mixer.clipAction(filterClip('Running_HoldingRifle', isLeg)).play();
    this.aimArms = mixer.clipAction(filterClip('Ranged_2H_Aiming', isUpperBody)).play();
    this.runArms = mixer.clipAction(filterClip('Running_HoldingRifle', isUpperBody)).play();
    this.shootArms = mixer.clipAction(filterClip('Ranged_2H_Shoot', isUpperBody));
    this.shootArms.setLoop(THREE.LoopOnce);
    this.fallBody = mixer.clipAction(getClip('Death_A'));
    this.fallBody.setLoop(THREE.LoopOnce);
    this.fallBody.clampWhenFinished = true;
    this.runWeight = 0;
    this.aimWeight = 0;
  }

  reset() {
    this.coins = HERO.START_COINS;
    this.lives = HERO.LIVES;
    this.placeInBase();
  }

  /** Used at the start of a run and after losing a life. */
  placeInBase() {
    this.x = HERO.START_X;
    this.z = HERO.START_Z;
    this.health = HERO.MAX_HEALTH;
    this.downTime = 0;
    this.fallBody.stop();
    this.heading = Math.PI;
    this.shotCooldown = 0;
    this.invulnerableTime = 0;
    this.stunTime = 0;
    this.shootArms.stop();
    this.root.visible = true;
    this.root.rotation.y = this.heading;
    this.root.position.set(this.x, 0.05, this.z);
  }

  get isDown() {
    return this.downTime > 0;
  }

  get arrowsPerShot() {
    return 1 + this.game.perks.getLevel('extraArrow');
  }

  get shotsPerSecond() {
    return this.getShotsPerSecond(this.game.shop.getLevel('fireRate'));
  }

  get damage() {
    return this.getDamage(this.game.shop.getLevel('damage'));
  }

  get range() {
    return this.getRange(this.game.shop.getLevel('range'));
  }

  // The shop also calls these with the next level, to show what changes.
  getShotsPerSecond(level) {
    return HERO.SHOTS_PER_SECOND * (1 + SHOP.FIRE_RATE_PER_LEVEL * level);
  }

  getDamage(level) {
    return HERO.DAMAGE * (1 + SHOP.DAMAGE_PER_LEVEL * level);
  }

  getRange(level) {
    return HERO.RANGE + SHOP.RANGE_PER_LEVEL * level;
  }

  get speed() {
    return HERO.SPEED * (1 + PERKS.boots.speed * this.game.perks.getLevel('boots'));
  }

  update(deltaSeconds, direction) {
    if (this.isDown) {
      this.updateFall(deltaSeconds);
      return;
    }
    this.invulnerableTime -= deltaSeconds;
    this.shotCooldown -= deltaSeconds;
    this.stunTime -= deltaSeconds;
    const isStunned = this.stunTime > 0;
    const isMoving = !isStunned && Math.hypot(direction.x, direction.z) > MOVE_THRESHOLD;
    if (isMoving) this.move(direction, deltaSeconds);

    const target = this.game.enemies.findNearest(this.x, this.z, this.range);
    if (target) this.heading = Math.atan2(target.x - this.x, target.z - this.z);
    if (target && this.shotCooldown <= 0) this.shoot(target);

    this.animate(deltaSeconds, direction, isMoving, Boolean(target));
  }

  move(direction, deltaSeconds) {
    const { MAX_X, MIN_Z, MAX_Z } = WORLD;
    const nextX = THREE.MathUtils.clamp(this.x + direction.x * this.speed * deltaSeconds, -MAX_X, MAX_X);
    const nextZ = THREE.MathUtils.clamp(this.z + direction.z * this.speed * deltaSeconds, MIN_Z, MAX_Z);
    this.moveAroundFence(nextX, nextZ);
    this.heading = Math.atan2(direction.x, direction.z);
  }

  /** The hero can only cross the fence line through the gate. */
  moveAroundFence(nextX, nextZ) {
    const { GATE_HALF_WIDTH, FENCE_THICKNESS } = WORLD;
    const touchesFence = Math.abs(nextX) > GATE_HALF_WIDTH && Math.abs(nextZ) < FENCE_THICKNESS;
    if (!touchesFence) {
      this.x = nextX;
      this.z = nextZ;
    } else if (Math.abs(this.z) >= FENCE_THICKNESS) {
      this.x = nextX;
      this.z = Math.sign(this.z) * FENCE_THICKNESS;
    } else {
      this.x = THREE.MathUtils.clamp(nextX, -GATE_HALF_WIDTH, GATE_HALF_WIDTH);
      this.z = nextZ;
    }
  }

  shoot(target) {
    const { enemies, perks, projectiles } = this.game;
    const interval = 1 / this.shotsPerSecond;
    const arrowCount = this.arrowsPerShot;
    this.shotCooldown = interval;
    for (let i = 0; i < arrowCount; i += 1) {
      // Extra arrows prefer enemies that are not already going to die.
      const arrowTarget = i === 0 ? target : enemies.findNearest(this.x, this.z, this.range) ?? target;
      const isCritical = Math.random() < PERKS.critical.chance * perks.getLevel('critical');
      projectiles.fire({
        x: this.x + (i - (arrowCount - 1) / 2) * 0.3,
        y: MUZZLE_HEIGHT,
        z: this.z,
        target: arrowTarget,
        damage: this.damage * (isCritical ? PERKS.critical.multiplier : 1),
        isCritical,
        bounces: perks.getLevel('bounce'),
        slow: PERKS.ice.slowPerLevel * perks.getLevel('ice'),
      });
    }
    this.shootArms.timeScale = this.shootArms.getClip().duration / Math.min(interval, MAX_SHOOT_ANIMATION_SECONDS);
    this.shootArms.reset().play();
    playSound('shoot');
  }

  heal() {
    if (!this.isDown) this.health = HERO.MAX_HEALTH;
  }

  /**
   * Costs health and knocks the hero back.
   * @param {{ x: number, z: number, damage: number }} hit Where it came from and how much it hurts.
   */
  takeHit(hit) {
    if (this.isDown || this.invulnerableTime > 0) return;
    this.health -= hit.damage;
    this.game.ui.flashDamage();
    if (this.health <= 0) {
      this.fall();
      return;
    }
    this.invulnerableTime = HERO.INVULNERABLE_SECONDS;
    this.stunTime = HERO.STUN_SECONDS;
    this.knockBackFrom(hit);
    playSound('heroHit');
  }

  knockBackFrom(source) {
    const distance = Math.hypot(this.x - source.x, this.z - source.z) || 1;
    const pushedX = this.x + (this.x - source.x) / distance;
    const pushedZ = this.z + (this.z - source.z) / distance;
    const isOutside = this.z < -WORLD.FENCE_THICKNESS;
    this.x = THREE.MathUtils.clamp(pushedX, -WORLD.MAX_X, WORLD.MAX_X);
    if (isOutside) this.z = THREE.MathUtils.clamp(pushedZ, WORLD.MIN_Z, -WORLD.FENCE_THICKNESS);
  }

  fall() {
    this.health = 0;
    this.lives -= 1;
    this.downTime = this.lives > 0 ? HERO.RESPAWN_SECONDS : HERO.FINAL_FALL_SECONDS;
    this.root.visible = true;
    for (const action of [this.idleLegs, this.runLegs, this.aimArms, this.runArms, this.shootArms]) {
      action.setEffectiveWeight(0);
    }
    this.fallBody.reset().play();
    playSound('heroFall');
  }

  updateFall(deltaSeconds) {
    this.downTime -= deltaSeconds;
    this.character.update(deltaSeconds);
    if (this.isDown) return;
    if (this.lives <= 0) {
      this.game.end('hero');
      return;
    }
    this.placeInBase();
    this.invulnerableTime = HERO.RESPAWN_PROTECTION;
  }

  animate(deltaSeconds, direction, isMoving, isAiming) {
    const turn = this.heading - this.root.rotation.y;
    const shortestTurn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.root.rotation.y += shortestTurn * Math.min(1, deltaSeconds * TURN_SPEED);
    this.root.position.set(this.x, this.z > 0 ? 0.05 : 0.02, this.z);
    // Blinks while invulnerable.
    this.root.visible = this.invulnerableTime <= 0 || Math.floor(this.invulnerableTime * 14) % 2 === 0;

    const blend = Math.min(1, deltaSeconds * 12);
    this.runWeight += (Number(isMoving) - this.runWeight) * blend;
    this.aimWeight += (Number(isAiming || !isMoving) - this.aimWeight) * blend;
    const facing = Math.sin(this.heading) * direction.x + Math.cos(this.heading) * direction.z;
    this.runLegs.timeScale = facing < -0.2 ? -1.1 : 1.1;
    this.runLegs.setEffectiveWeight(this.runWeight);
    this.idleLegs.setEffectiveWeight(1 - this.runWeight);
    const shootWeight = this.shootArms.isRunning() ? 1 : 0;
    this.shootArms.setEffectiveWeight(shootWeight);
    this.aimArms.setEffectiveWeight(this.aimWeight * (1 - shootWeight));
    this.runArms.setEffectiveWeight((1 - this.aimWeight) * (1 - shootWeight));
    this.character.update(deltaSeconds);
  }
}
