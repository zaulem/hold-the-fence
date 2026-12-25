import { ABILITIES, ENEMY_PATH, WORLD } from './config.js';

const LAST_WAYPOINT = ENEMY_PATH.length - 1;
const BOW_HEIGHT = 0.95;
const GATE_POSITION = Object.freeze({ x: 0, z: 0 });
/** Share of the animation after which the arrow leaves the bow or the heal lands. */
const ACTION_RELEASE_SHARE = 0.45;

/** Stops the enemy to play a clip once, and runs `onRelease` in the middle of it. */
function startAction(enemy, clip, seconds, onRelease) {
  enemy.action = { timeLeft: seconds, releaseTime: seconds * (1 - ACTION_RELEASE_SHARE), onRelease };
  enemy.character.play(clip, { seconds, loop: false });
}

/** Returns true while an action is still playing. */
function continueAction(enemy, { enemies }, deltaSeconds) {
  const { action } = enemy;
  if (!action) return false;
  action.timeLeft -= deltaSeconds;
  if (action.onRelease && action.timeLeft <= action.releaseTime) {
    action.onRelease();
    action.onRelease = null;
  }
  if (action.timeLeft > 0) return true;
  enemy.action = null;
  if (enemy.state === 'walking') enemies.startWalking(enemy);
  return false;
}

/** Speeds up for good once half of its health is gone. */
function runBarbarian(enemy, { enemies, particles }) {
  const isHurt = enemy.health < enemy.maxHealth * ABILITIES.RAGE_HEALTH_SHARE;
  if (!isHurt || enemy.isEnraged) return false;
  enemy.isEnraged = true;
  enemy.speed *= ABILITIES.RAGE_SPEED;
  particles.burst(enemy.x, enemy.stats.scale * 2, enemy.z, 'magic', 8);
  if (enemy.state === 'walking') enemies.startWalking(enemy);
  return false;
}

const isHeroOutside = ({ hero }) => !hero.isDown && hero.z < -WORLD.FENCE_THICKNESS;

/** The hero while outside the fence and within reach; otherwise the gate. */
function getRangerTarget(enemy, game) {
  const { hero } = game;
  const isInReach = Math.hypot(hero.x - enemy.x, hero.z - enemy.z) < ABILITIES.BOW_RANGE;
  return isHeroOutside(game) && isInReach ? hero : GATE_POSITION;
}

/** Stops on the path as soon as the gate is within reach, and shoots it unless the hero goes out. */
function runRanger(enemy, game, deltaSeconds) {
  const { enemies, enemyArrows, hero } = game;
  const target = getRangerTarget(enemy, game);
  const isInPosition = Math.hypot(enemy.x, enemy.z) < ABILITIES.BOW_GATE_RANGE;
  if (enemy.action || isInPosition) {
    enemies.turnTo(enemy, Math.atan2(target.x - enemy.x, target.z - enemy.z), deltaSeconds);
  }
  if (continueAction(enemy, game, deltaSeconds)) return true;

  enemy.abilityCooldown -= deltaSeconds;
  if (enemy.abilityCooldown <= 0 && (target === hero || isInPosition)) {
    enemy.abilityCooldown = ABILITIES.BOW_COOLDOWN;
    startAction(enemy, 'Ranged_Bow_Release', ABILITIES.BOW_SECONDS, () => {
      // The hero may have crossed the gate meanwhile. The arrow does not follow, so moving avoids it.
      const { x: targetX, z: targetZ } = getRangerTarget(enemy, game);
      enemyArrows.fire({ x: enemy.x, y: BOW_HEIGHT, z: enemy.z, targetX, targetZ, stats: enemy.stats });
    });
    return true;
  }
  if (isInPosition) enemy.character.play('Ranged_Bow_Idle');
  return isInPosition;
}

/** Heals nearby enemies every few seconds. */
function runCursedMage(enemy, game, deltaSeconds) {
  if (continueAction(enemy, game, deltaSeconds)) return true;
  enemy.abilityCooldown -= deltaSeconds;
  if (enemy.abilityCooldown > 0) return false;
  const wounded = game.enemies.alive.filter((ally) => {
    const isWounded = ally.health > 0 && ally.health < ally.maxHealth;
    return isWounded && Math.hypot(ally.x - enemy.x, ally.z - enemy.z) < ABILITIES.HEAL_RADIUS;
  });
  if (wounded.length === 0) return false;
  enemy.abilityCooldown = ABILITIES.HEAL_COOLDOWN;
  startAction(enemy, 'Ranged_Magic_Raise', ABILITIES.HEAL_SECONDS, () => {
    for (const ally of wounded) {
      if (ally.health <= 0) continue;
      ally.health = Math.min(ally.maxHealth, ally.health + ally.maxHealth * ABILITIES.HEAL_SHARE);
      game.particles.burst(ally.x, ally.stats.scale * 1.5, ally.z, 'heal', 6);
    }
  });
  return true;
}

/** Hunts the hero outside the fence; otherwise it goes for the gate. */
function runClone(enemy, game, deltaSeconds) {
  const { enemies, hero } = game;
  if (!isHeroOutside(game)) return false;
  if (enemy.state === 'attacking') enemies.startWalking(enemy);
  // After the hunt it walks straight to the gate instead of returning to the path.
  enemy.waypoint = LAST_WAYPOINT;
  enemies.moveTowards(enemy, hero.x, hero.z, deltaSeconds);
  return true;
}

const ABILITY_RUNNERS = {
  barbarian: runBarbarian,
  ranger: runRanger,
  cursedMage: runCursedMage,
  clone: runClone,
};

/** Runs the special rule of an enemy. Returns true when it replaces walking and attacking this frame. */
export function runAbility(enemy, game, deltaSeconds) {
  return ABILITY_RUNNERS[enemy.type]?.(enemy, game, deltaSeconds) ?? false;
}
