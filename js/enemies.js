import * as THREE from 'three';
import { ENEMY, ENEMY_PATH, ENEMY_TYPES, HERO } from './config.js';
import { Character } from './models.js';

const LAST_WAYPOINT = ENEMY_PATH.length - 1;
const TURN_SPEED = 8;
const HIT_FLASH_SECONDS = 0.09;
/** Speed at which the walking clips look natural, used to match feet and movement. */
const WALK_CLIP_SPEED = 1.5;
const RUN_CLIP_SPEED = 3;
const SHADOW_MATERIAL = new THREE.MeshBasicMaterial({ color: '#2b2233', transparent: true, opacity: 0.28, depthWrite: false });
const SHADOW_GEOMETRY = new THREE.CircleGeometry(0.6, 16).rotateX(-Math.PI / 2);

const ATTACK_CLIPS = { boss: 'Melee_2H_Attack_Spin' };
const DEFAULT_ATTACK_CLIP = 'Melee_1H_Attack_Chop';

/** Life cycle: spawning → walking → attacking → (summoning, mages only) → dying. */
export class EnemyManager {
  constructor(game) {
    this.game = game;
    this.alive = [];
    this.dying = [];
    /** Finished characters by type. Reusing them avoids stutter when a wave starts. */
    this.pools = Object.fromEntries(Object.keys(ENEMY_TYPES).map((type) => [type, []]));
  }

  get isFull() {
    return this.alive.length >= ENEMY.MAX_ON_SCREEN;
  }

  spawn(type, position = null) {
    const stats = ENEMY_TYPES[type];
    const { number: wave } = this.game.waves;
    const [startX, startZ] = ENEMY_PATH[0];
    const health = stats.health * ENEMY.HEALTH_GROWTH ** (wave - 1);
    const laneOffset = (Math.random() - 0.5) * 1.1;
    const enemy = {
      type,
      stats,
      character: this.pools[type].pop() ?? this.createCharacter(type),
      health,
      maxHealth: health,
      armor: stats.armor && stats.armor * (1 + ENEMY.ARMOR_GROWTH * (wave - stats.firstWave)),
      x: position?.x ?? startX + laneOffset,
      z: position?.z ?? startZ + (Math.random() - 0.5),
      waypoint: position?.waypoint ?? 1,
      laneOffset,
      queueOffset: Math.random() * 0.9,
      state: 'spawning',
      stateTime: ENEMY.SPAWN_SECONDS,
      attackCooldown: 0,
      incomingDamage: 0,
      flashTime: 0,
      slowTime: 0,
      slowShare: 0,
    };
    const { character } = enemy;
    character.root.position.set(enemy.x, 0, enemy.z);
    character.root.rotation.y = 0;
    character.root.visible = true;
    character.play('Skeletons_Spawn_Ground', { seconds: ENEMY.SPAWN_SECONDS, loop: false });
    this.alive.push(enemy);
    this.game.onEnemySpawned(enemy);
    return enemy;
  }

  createCharacter(type) {
    const character = new Character(type, ENEMY_TYPES[type].scale);
    const shadow = new THREE.Mesh(SHADOW_GEOMETRY, SHADOW_MATERIAL);
    shadow.position.y = 0.06;
    character.root.add(shadow);
    this.game.stage.scene.add(character.root);
    return character;
  }

  get bosses() {
    return this.alive.filter((enemy) => enemy.type === 'boss');
  }

  /** Nearest enemy that arrows already in flight will not kill. */
  findNearest(x, z, range, excluded = null) {
    let nearest = null;
    let nearestDistance = range;
    for (const enemy of this.alive) {
      if (enemy.state === 'summoning' || enemy.health <= enemy.incomingDamage || excluded?.has(enemy)) continue;
      const distance = Math.hypot(enemy.x - x, enemy.z - z);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = enemy;
      }
    }
    return nearest;
  }

  getDamageAfterArmor(enemy, damage) {
    return Math.max(damage - enemy.armor, damage * (1 - ENEMY.MAX_ARMOR_SHARE));
  }

  hit(enemy, damage, { slow = 0, isCritical = false } = {}) {
    if (enemy.health <= 0) return;
    this.game.overlay.showDamage(enemy, damage, isCritical);
    enemy.health -= damage;
    enemy.flashTime = HIT_FLASH_SECONDS;
    if (slow > 0) {
      enemy.slowTime = ENEMY.SLOW_SECONDS;
      enemy.slowShare = slow;
    }
    this.game.particles.burst(enemy.x, enemy.stats.scale, enemy.z, 'bone', 2);
    // Tiny leftovers come from rounding, not from real health.
    if (enemy.health > 1e-6) return;
    enemy.health = 0;
    if (enemy.type === 'mage') this.startSummoning(enemy);
    else this.kill(enemy);
  }

  startSummoning(enemy) {
    enemy.state = 'summoning';
    enemy.stateTime = ENEMY.SUMMON_SECONDS;
    enemy.character.play('Ranged_Magic_Raise', { seconds: ENEMY.SUMMON_SECONDS, loop: false });
  }

  finishSummoning(mage) {
    this.kill(mage);
    this.game.particles.burst(mage.x, 0.8, mage.z, 'magic', 14);
    for (let i = 0; i < ENEMY.MAGE_SUMMON_COUNT; i += 1) {
      if (this.isFull) return;
      this.spawn('minion', { x: mage.x + (i ? 0.7 : -0.7), z: mage.z, waypoint: mage.waypoint });
    }
  }

  kill(enemy) {
    enemy.state = 'dying';
    enemy.stateTime = ENEMY.DEATH_SECONDS;
    enemy.character.setTint({});
    enemy.character.play('Skeletons_Death', { seconds: ENEMY.DEATH_SECONDS, loop: false, fade: 0.05 });
    this.alive.splice(this.alive.indexOf(enemy), 1);
    this.dying.push(enemy);
    this.game.onEnemyKilled(enemy);
  }

  update(deltaSeconds) {
    // Copy: killing or summoning changes the list while it is being read.
    for (const enemy of [...this.alive]) this.updateEnemy(enemy, deltaSeconds);
    this.dying = this.dying.filter((enemy) => {
      enemy.stateTime -= deltaSeconds;
      enemy.character.update(deltaSeconds);
      if (enemy.stateTime > 0) return true;
      this.release(enemy);
      return false;
    });
  }

  updateEnemy(enemy, deltaSeconds) {
    enemy.stateTime -= deltaSeconds;
    enemy.flashTime -= deltaSeconds;
    enemy.slowTime -= deltaSeconds;
    const isSlowed = enemy.slowTime > 0;
    const enemyDelta = deltaSeconds * (isSlowed ? 1 - enemy.slowShare : 1);

    if (enemy.state === 'summoning') {
      if (enemy.stateTime <= 0) this.finishSummoning(enemy);
    } else if (enemy.state === 'spawning') {
      if (enemy.stateTime <= 0) this.startWalking(enemy);
    } else {
      if (enemy.state === 'walking') this.walk(enemy, enemyDelta);
      else this.attack(enemy, enemyDelta);
      this.touchHero(enemy);
    }

    enemy.character.setTint({ isHit: enemy.flashTime > 0, isSlowed });
    enemy.character.root.position.set(enemy.x, 0.04, enemy.z);
    enemy.character.update(enemyDelta);
  }

  startWalking(enemy) {
    enemy.state = 'walking';
    const isRunner = enemy.type === 'rogue';
    const clip = isRunner ? 'Running_A' : 'Skeletons_Walking';
    const clipSpeed = isRunner ? RUN_CLIP_SPEED : WALK_CLIP_SPEED * enemy.stats.scale;
    enemy.character.play(clip, { speed: enemy.stats.speed / clipSpeed });
  }

  walk(enemy, deltaSeconds) {
    const isLast = enemy.waypoint === LAST_WAYPOINT;
    const [waypointX, waypointZ] = ENEMY_PATH[enemy.waypoint];
    // At the gate they spread sideways and queue, so they do not overlap.
    const targetX = waypointX + enemy.laneOffset * (isLast ? 2 : 1);
    const targetZ = waypointZ - (isLast ? enemy.stats.radius * 0.6 + enemy.queueOffset : 0);
    const offsetX = targetX - enemy.x;
    const offsetZ = targetZ - enemy.z;
    const distance = Math.hypot(offsetX, offsetZ);
    if (distance < 0.1) {
      if (isLast) enemy.state = 'attacking';
      else enemy.waypoint += 1;
      return;
    }
    const step = Math.min(distance, enemy.stats.speed * deltaSeconds);
    enemy.x += (offsetX / distance) * step;
    enemy.z += (offsetZ / distance) * step;
    this.turnTo(enemy, Math.atan2(offsetX, offsetZ), deltaSeconds);
  }

  attack(enemy, deltaSeconds) {
    this.turnTo(enemy, 0, deltaSeconds);
    enemy.attackCooldown -= deltaSeconds;
    if (enemy.attackCooldown > 0) return;
    enemy.attackCooldown = ENEMY.ATTACK_INTERVAL;
    const clip = ATTACK_CLIPS[enemy.type] ?? DEFAULT_ATTACK_CLIP;
    enemy.character.play(clip, { seconds: ENEMY.ATTACK_INTERVAL, loop: false });
    this.game.damageGate(enemy.stats.damage, enemy.x);
  }

  turnTo(enemy, angle, deltaSeconds) {
    const { rotation } = enemy.character.root;
    const turn = Math.atan2(Math.sin(angle - rotation.y), Math.cos(angle - rotation.y));
    rotation.y += turn * Math.min(1, deltaSeconds * TURN_SPEED);
  }

  touchHero(enemy) {
    const { hero } = this.game;
    const distance = Math.hypot(enemy.x - hero.x, enemy.z - hero.z);
    if (distance < enemy.stats.radius + HERO.RADIUS) hero.takeHit(enemy);
  }

  release(enemy) {
    enemy.character.stopAll();
    enemy.character.root.visible = false;
    this.pools[enemy.type].push(enemy.character);
  }

  clear() {
    [...this.alive, ...this.dying].forEach((enemy) => this.release(enemy));
    this.alive = [];
    this.dying = [];
  }
}
