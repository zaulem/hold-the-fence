import * as THREE from 'three';
import { ENEMY, ENEMY_PATH, ENEMY_TYPES, GIANT, HERO, SPAWN_PLAN } from './config.js';
import { runAbility } from './abilities.js';
import { Character } from './models.js';

const LAST_WAYPOINT = ENEMY_PATH.length - 1;
const TURN_SPEED = 8;
const HIT_FLASH_SECONDS = 0.09;
/** Speed at which the walking clips look natural, used to match feet and movement. */
const WALK_CLIP_SPEED = 1.5;
const RUN_CLIP_SPEED = 3;
const MIN_RUN_SPEED = 2.2;
const SWARM_SPREAD = 1.6;
const SHADOW_MATERIAL = new THREE.MeshBasicMaterial({ color: '#2b2233', transparent: true, opacity: 0.28, depthWrite: false });
const SHADOW_GEOMETRY = new THREE.CircleGeometry(0.6, 16).rotateX(-Math.PI / 2);

const ATTACK_CLIPS = {
  boneKing: 'Melee_2H_Attack_Spin',
  knight: 'Melee_2H_Attack_Spin',
  barbarian: 'Melee_2H_Attack_Chop',
};
const DEFAULT_ATTACK_CLIP = 'Melee_1H_Attack_Chop';
const SKELETON_CLIPS = { spawn: 'Skeletons_Spawn_Ground', walk: 'Skeletons_Walking', death: 'Skeletons_Death' };
const CURSED_CLIPS = { spawn: 'Spawn_Ground', walk: 'Walking_A', death: 'Death_A' };

const getClips = ({ stats }) => (stats.isCursed ? CURSED_CLIPS : SKELETON_CLIPS);

function getHealthMultiplier(wave) {
  const steepWaves = Math.max(0, Math.min(wave, ENEMY.STEEP_TO_WAVE) - ENEMY.STEEP_FROM_WAVE);
  const normalWaves = wave - 1 - steepWaves;
  return ENEMY.HEALTH_GROWTH ** normalWaves * ENEMY.STEEP_HEALTH_GROWTH ** steepWaves;
}

function getStats(type, isGiant) {
  const stats = ENEMY_TYPES[type];
  if (!isGiant) return stats;
  return {
    ...stats,
    health: stats.health * GIANT.HEALTH,
    speed: stats.speed * GIANT.SPEED,
    damage: stats.damage * GIANT.DAMAGE,
    coins: stats.coins * GIANT.REWARD,
    score: stats.score * GIANT.REWARD,
    scale: stats.scale * GIANT.SCALE,
    radius: stats.radius * GIANT.SCALE,
  };
}

/** Life cycle: spawning → walking → attacking → (summoning, skeleton mages only) → dying. */
export class EnemyManager {
  constructor(game) {
    this.game = game;
    this.alive = [];
    this.dying = [];
    /** Finished characters by type. Reusing them avoids stutter when a wave starts. */
    this.pools = Object.fromEntries(Object.keys(ENEMY_TYPES).map((type) => [type, []]));
  }

  get isFull() {
    return !this.hasRoomFor(1);
  }

  get bosses() {
    return this.alive.filter(({ stats }) => stats.isBoss);
  }

  hasRoomFor(count) {
    return this.alive.length + count <= ENEMY.MAX_ON_SCREEN;
  }

  /** Spawns one enemy, or a whole group for types such as the swarm. */
  spawnGroup({ type, isGiant = false }) {
    const { groupSize = 1 } = ENEMY_TYPES[type];
    const [startX, startZ] = ENEMY_PATH[0];
    for (let i = 0; i < groupSize; i += 1) {
      const spread = groupSize > 1 ? SWARM_SPREAD : 1;
      const x = startX + (Math.random() - 0.5) * spread;
      const z = startZ + (Math.random() - 0.5) * spread;
      this.spawn(type, { x, z, waypoint: 1 }, isGiant);
    }
  }

  spawn(type, { x, z, waypoint }, isGiant = false) {
    const stats = getStats(type, isGiant);
    const { number: wave } = this.game.waves;
    const health = stats.health * getHealthMultiplier(wave);
    const wavesSinceDebut = Math.max(0, wave - (SPAWN_PLAN[type]?.first ?? wave));
    const enemy = {
      type,
      stats,
      isGiant,
      character: this.pools[type].pop() ?? this.createCharacter(type),
      health,
      maxHealth: health,
      armor: stats.armor * (1 + ENEMY.ARMOR_GROWTH * wavesSinceDebut),
      speed: stats.speed,
      x,
      z,
      waypoint,
      laneOffset: (Math.random() - 0.5) * 1.1,
      queueOffset: Math.random() * 0.9,
      state: 'spawning',
      stateTime: ENEMY.SPAWN_SECONDS,
      attackCooldown: 0,
      incomingDamage: 0,
      flashTime: 0,
      slowTime: 0,
      slowShare: 0,
      isEnraged: false,
      abilityCooldown: 0,
      action: null,
    };
    const { root } = enemy.character;
    root.scale.setScalar(stats.scale);
    root.position.set(x, 0, z);
    root.rotation.y = 0;
    root.visible = true;
    enemy.character.play(getClips(enemy).spawn, { seconds: ENEMY.SPAWN_SECONDS, loop: false });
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

  getDamageAfterArmor(enemy, damage, ignoresArmor = false) {
    if (ignoresArmor) return damage;
    return Math.max(damage - enemy.armor, damage * (1 - ENEMY.MAX_ARMOR_SHARE));
  }

  hit(enemy, damage, { slow = 0, isCritical = false, isFromTower = false } = {}) {
    if (enemy.health <= 0) return;
    this.game.overlay.showDamage(enemy, damage, { isCritical, isFromTower });
    enemy.health -= damage;
    enemy.flashTime = HIT_FLASH_SECONDS;
    if (slow > 0) {
      enemy.slowTime = ENEMY.SLOW_SECONDS;
      enemy.slowShare = slow;
    }
    this.game.particles.burst(enemy.x, enemy.stats.scale, enemy.z, enemy.stats.isCursed ? 'magic' : 'bone', 2);
    // Tiny leftovers come from rounding, not from real health.
    if (enemy.health > 1e-6) return;
    enemy.health = 0;
    if (enemy.type === 'mage') this.startSummoning(enemy);
    else this.kill(enemy);
  }

  /** Hurts everyone around a point except the enemy that already took the full hit. */
  splash(center, radius, damage, options) {
    for (const enemy of [...this.alive]) {
      const isInside = Math.hypot(enemy.x - center.x, enemy.z - center.z) < radius;
      if (enemy !== center && enemy.state !== 'summoning' && isInside) {
        this.hit(enemy, this.getDamageAfterArmor(enemy, damage), options);
      }
    }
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
    enemy.character.setTint();
    enemy.character.play(getClips(enemy).death, { seconds: ENEMY.DEATH_SECONDS, loop: false, fade: 0.05 });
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
      const isBusy = runAbility(enemy, this.game, enemyDelta);
      if (!isBusy && enemy.state === 'walking') this.walk(enemy, enemyDelta);
      else if (!isBusy) this.attack(enemy, enemyDelta);
      this.touchHero(enemy);
    }

    enemy.character.setTint({ isHit: enemy.flashTime > 0, isSlowed, isEnraged: enemy.isEnraged });
    enemy.character.root.position.set(enemy.x, 0.04, enemy.z);
    enemy.character.update(enemyDelta);
  }

  startWalking(enemy) {
    enemy.state = 'walking';
    const isRunning = enemy.speed > MIN_RUN_SPEED;
    const clip = isRunning ? 'Running_A' : getClips(enemy).walk;
    const clipSpeed = isRunning ? RUN_CLIP_SPEED : WALK_CLIP_SPEED * enemy.stats.scale;
    enemy.character.play(clip, { speed: enemy.speed / clipSpeed });
  }

  walk(enemy, deltaSeconds) {
    const isLast = enemy.waypoint === LAST_WAYPOINT;
    const [waypointX, waypointZ] = ENEMY_PATH[enemy.waypoint];
    // At the gate they spread sideways and queue, so they do not overlap.
    const targetX = waypointX + enemy.laneOffset * (isLast ? 2 : 1);
    const targetZ = waypointZ - (isLast ? enemy.stats.radius * 0.6 + enemy.queueOffset : 0);
    if (!this.moveTowards(enemy, targetX, targetZ, deltaSeconds)) return;
    if (isLast) enemy.state = 'attacking';
    else enemy.waypoint += 1;
  }

  /** Moves one step and returns true on arrival. */
  moveTowards(enemy, targetX, targetZ, deltaSeconds) {
    const offsetX = targetX - enemy.x;
    const offsetZ = targetZ - enemy.z;
    const distance = Math.hypot(offsetX, offsetZ);
    if (distance < 0.1) return true;
    const step = Math.min(distance, enemy.speed * deltaSeconds);
    enemy.x += (offsetX / distance) * step;
    enemy.z += (offsetZ / distance) * step;
    this.turnTo(enemy, Math.atan2(offsetX, offsetZ), deltaSeconds);
    return false;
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

  touchHero({ x, z, stats }) {
    const { hero } = this.game;
    const distance = Math.hypot(x - hero.x, z - hero.z);
    if (distance < stats.radius + HERO.RADIUS) hero.takeHit({ x, z, damage: stats.heroDamage });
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
