import { GATE, MAX_FRAME_SECONDS, PERKS, WAVE } from './config.js';
import { playSound, unlockAudio } from './audio.js';
import { CoinManager } from './coins.js';
import { EnemyArrowManager } from './enemy-arrows.js';
import { EnemyManager } from './enemies.js';
import { Guide } from './guide.js';
import { Hero } from './hero.js';
import { onLanguageChange, translate } from './i18n.js';
import { InputController } from './input.js';
import { loadModels } from './models.js';
import { WorldOverlay } from './overlay.js';
import { ParticleSystem } from './particles.js';
import { PerkCollection } from './perks.js';
import { ProjectileManager } from './projectiles.js';
import { Stage } from './scene.js';
import { ScoreBoard } from './score.js';
import { Shop } from './shop.js';
import { TowerManager } from './towers.js';
import { UserInterface } from './ui.js';
import { WaveManager } from './waves.js';

/** Connects every system and holds the state they share. */
class Game {
  constructor(stage, ui) {
    this.stage = stage;
    this.ui = ui;
    this.state = 'menu'; // 'menu' | 'playing' | 'choosing' | 'paused'
    this.gate = { health: GATE.HEALTH, maxHealth: GATE.HEALTH };
    this.perkDelay = 0;
    this.score = new ScoreBoard();
    this.guide = new Guide(ui);
    this.overlay = new WorldOverlay(this);
    this.perks = new PerkCollection();
    this.particles = new ParticleSystem(stage.scene);
    this.waves = new WaveManager(this);
    this.enemies = new EnemyManager(this);
    this.enemyArrows = new EnemyArrowManager(this);
    this.projectiles = new ProjectileManager(this);
    this.coins = new CoinManager(this);
    this.towers = new TowerManager(this);
    this.shop = new Shop(this);
    this.hero = new Hero(this);
    this.input = new InputController(
      stage.renderer.domElement,
      document.getElementById('joystick'),
      document.getElementById('joystick-knob'),
    );
    ui.onPlay(() => this.start());
    ui.onTogglePause(() => this.togglePause());
    ui.onRestart(() => this.restart());
    onLanguageChange(() => { if (this.state !== 'menu') this.guide.refresh(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.togglePause();
    });
    ui.hideNotice();
    ui.showStart(this.score.best);
  }

  start() {
    unlockAudio();
    this.enemies.clear();
    this.projectiles.clear();
    this.enemyArrows.clear();
    this.coins.clear();
    this.particles.clear();
    this.overlay.clear();
    this.score.reset();
    this.perks.reset();
    this.waves.reset();
    this.towers.reset();
    this.shop.reset();
    this.hero.reset();
    this.guide.reset();
    this.perkDelay = 0;
    this.gate.maxHealth = GATE.HEALTH;
    this.gate.health = GATE.HEALTH;
    this.stage.gate.visible = true;
    this.stage.refreshShadows();
    this.state = 'playing';
    this.input.setEnabled(true);
    this.overlay.setVisible(true);
    this.refreshPanel();
    this.ui.updateBosses([]);
    this.ui.showGame();
  }

  togglePause() {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    const isPaused = this.state === 'playing';
    this.state = isPaused ? 'paused' : 'playing';
    this.input.setEnabled(!isPaused);
    this.ui.setPaused(isPaused);
  }

  /** Leaves the current run from the pause menu. A best score is still saved. */
  restart() {
    if (this.state !== 'paused') return;
    this.score.finishRun();
    this.ui.setPaused(false);
    this.start();
  }

  refreshPanel() {
    const { damage, shotsPerSecond, arrowsPerShot } = this.hero;
    this.ui.updatePanel({ damage, shotsPerSecond, arrowsPerShot, perkLevels: this.perks.levels });
  }

  update(deltaSeconds) {
    if (this.state !== 'playing') return;
    this.waves.update(deltaSeconds);
    this.hero.update(deltaSeconds, this.input.direction);
    // The last fall ends the run in the middle of a frame.
    if (this.state !== 'playing') return;
    this.towers.update(deltaSeconds);
    this.projectiles.update(deltaSeconds);
    this.enemies.update(deltaSeconds);
    this.enemyArrows.update(deltaSeconds);
    this.coins.update(deltaSeconds);
    this.shop.update(deltaSeconds);
    this.particles.update(deltaSeconds);
    this.overlay.update(deltaSeconds);
    this.guide.update(deltaSeconds, Math.hypot(this.input.direction.x, this.input.direction.z) > 0);
    this.updateHud();
    if (this.gate.health <= 0) this.end('gate');
    else this.updatePerkDelay(deltaSeconds);
  }

  updateHud() {
    const isPlaying = this.state !== 'menu';
    this.ui.updateHud({
      coins: this.hero.coins,
      lives: this.hero.lives,
      downSeconds: isPlaying ? this.hero.downTime : 0,
      wave: this.waves.number,
      nextPerkWave: this.waves.nextPerkWave,
      clearedCount: this.waves.clearedCount,
      score: this.score.current,
    });
    this.ui.updateBosses(this.enemies.bosses);
  }

  updatePerkDelay(deltaSeconds) {
    if (this.perkDelay <= 0) return;
    this.perkDelay -= deltaSeconds;
    if (this.perkDelay <= 0) this.offerPerks();
  }

  damageGate(amount, x) {
    this.gate.health -= amount;
    this.particles.burst(x, 0.8, -0.2, 'wood', 3);
    this.overlay.shakeGate();
    playSound('gateHit');
  }

  healGate(amount) {
    this.gate.health = Math.min(this.gate.maxHealth, this.gate.health + amount);
  }

  onEnemySpawned({ type, isGiant }) {
    this.guide.onEnemySpawned(isGiant ? 'giant' : type);
  }

  onPurchase() {
    this.guide.onPurchase();
    this.refreshPanel();
  }

  onEnemyKilled(enemy) {
    const isLucky = Math.random() < PERKS.luck.chance * this.perks.getLevel('luck');
    this.score.addKill(enemy.stats.score);
    this.coins.drop(enemy.x, enemy.z, enemy.stats.coins * (isLucky ? 2 : 1));
    this.particles.burst(enemy.x, 0.6, enemy.z, enemy.stats.isCursed ? 'magic' : 'bone', 8);
    playSound('kill');
  }

  onWaveStarted() {
    const { bosses, number: wave } = this.waves;
    const messages = ['waveStart', 'bossWave', 'bossesWave'];
    this.ui.showBanner(translate(messages[bosses.length], { wave }));
    if (bosses.length > 0) playSound('boss');
  }

  onWaveCleared() {
    const { number: wave } = this.waves;
    const bonus = WAVE.SCORE_BONUS * wave;
    this.score.addBonus(bonus);
    this.coins.collectAll();
    this.hero.heal();
    this.healGate(this.gate.maxHealth * PERKS.autoRepair.share * this.perks.getLevel('autoRepair'));
    this.ui.showBanner(translate('waveCleared', { score: bonus }));
    if (wave % WAVE.PERK_EVERY === 0) this.perkDelay = WAVE.PERK_DELAY;
  }

  offerPerks() {
    const choices = this.perks.drawChoices({ hasTowers: this.towers.hasTowers });
    if (choices.length === 0) return;
    this.state = 'choosing';
    this.input.setEnabled(false);
    this.ui.choosePerk(this.waves.number, choices, (id) => {
      this.perks.add(id);
      this.refreshPanel();
      playSound('upgrade');
      this.state = 'playing';
      this.input.setEnabled(true);
    });
  }

  /** @param {'gate' | 'hero'} cause */
  end(cause) {
    this.state = 'menu';
    this.input.setEnabled(false);
    this.stage.gate.visible = cause !== 'gate';
    this.overlay.setVisible(false);
    this.ui.hideNotice();
    this.updateHud();
    this.stage.refreshShadows();
    const isNewBest = this.score.finishRun();
    playSound('gameOver');
    this.ui.showGameOver({
      cause,
      wave: this.waves.number,
      kills: this.score.kills,
      score: this.score.current,
      best: this.score.best,
      isNewBest,
    });
  }
}

function startLoop(game) {
  let previousTime = performance.now();
  game.stage.renderer.setAnimationLoop((time) => {
    // Capped so a slow frame or a hidden tab does not make enemies jump.
    const deltaSeconds = Math.min(MAX_FRAME_SECONDS, Math.max(0, time - previousTime) / 1000);
    previousTime = time;
    game.update(deltaSeconds);
    game.stage.render(deltaSeconds, game.hero.z);
  });
}

async function main() {
  const ui = new UserInterface();
  ui.showLoading(0);
  try {
    const stage = new Stage(document.getElementById('game-canvas'));
    await loadModels((percent) => ui.showLoading(percent));
    stage.addProps();
    const game = new Game(stage, ui);
    startLoop(game);
    return game;
  } catch (error) {
    console.error(error);
    ui.showLoadError();
    return null;
  }
}

main();
