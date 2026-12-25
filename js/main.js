import { COIN, GATE, MAX_FRAME_SECONDS, PERKS, TOWER, TOWER_SPECIALIZATIONS, WAVE } from './config.js';
import { playSound, unlockAudio } from './audio.js';
import { CoinManager } from './coins.js';
import { EnemyArrowManager } from './enemy-arrows.js';
import { EnemyManager } from './enemies.js';
import { Guide } from './guide.js';
import { Hero } from './hero.js';
import { onLanguageChange, translate } from './i18n.js';
import { InfoDialog } from './info-dialog.js';
import { InputController } from './input.js';
import { loadModels } from './models.js';
import { WorldOverlay } from './overlay.js';
import { ParticleSystem } from './particles.js';
import { PerkCollection } from './perks.js';
import { ProjectileManager } from './projectiles.js';
import { RangeIndicator } from './range-indicator.js';
import { Stage } from './scene.js';
import { ScoreBoard } from './score.js';
import { ShockwaveManager } from './shockwaves.js';
import { Shop } from './shop.js';
import { TowerManager } from './towers.js';
import { UserInterface } from './ui.js';
import { getBossReward, WaveManager } from './waves.js';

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
    this.shockwaves = new ShockwaveManager(stage.scene);
    this.waves = new WaveManager(this);
    this.enemies = new EnemyManager(this);
    this.enemyArrows = new EnemyArrowManager(this);
    this.projectiles = new ProjectileManager(this);
    this.coins = new CoinManager(this);
    this.towers = new TowerManager(this);
    this.shop = new Shop(this);
    this.hero = new Hero(this);
    this.rangeIndicator = new RangeIndicator(this);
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
    this.shockwaves.clear();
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
    const towers = this.towers.built.map((tower) => ({
      ...this.towers.getStats(tower, tower.level),
      level: tower.level,
      nameKey: tower.specialization ? `pads.${tower.specialization}` : `towerNames.${tower.id}`,
    }));
    this.ui.updatePanel({ damage, shotsPerSecond, arrowsPerShot, towers, perkLevels: this.perks.levels });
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
    this.shockwaves.update(deltaSeconds);
    this.overlay.update(deltaSeconds);
    this.guide.update(deltaSeconds, Math.hypot(this.input.direction.x, this.input.direction.z) > 0);
    this.rangeIndicator.update();
    this.updateTileCard();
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
      // Counts down once the reward was seen and the upgrade chosen.
      nextWaveSeconds: isPlaying && this.perkDelay <= 0 ? this.waves.bossBreakSeconds : 0,
      score: this.score.current,
    });
    this.ui.updateBosses(this.enemies.bosses);
  }

  updateTileCard() {
    const { activePad } = this.shop;
    if (!activePad) {
      this.ui.updateTileCard(null);
      return;
    }
    const isMaxed = activePad.level >= activePad.maxLevel;
    this.ui.updateTileCard({
      title: `${translate(this.shop.getLabelKey(activePad))} · ${translate('level', { level: activePad.level })}`,
      text: translate(isMaxed ? 'tiles.maxed' : this.shop.getDescriptionKey(activePad)),
      changes: isMaxed ? [] : this.shop.getChanges(activePad),
    });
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

  onPurchase(pad, { label, from, to }) {
    const tower = this.towers.find(pad.id);
    const change = from === null ? to : `${from} → ${to}`;
    const text = `${translate(`changes.${label}`)} ${change}`;
    if (tower) this.overlay.showText(tower.x, 3.6, tower.z, text);
    else this.overlay.showText(pad.x, 1.8, pad.z, text);
    this.guide.onPurchase();
    this.refreshPanel();
    if (tower && this.towers.canSpecialize(pad.id)) this.offerSpecialization(pad.id);
  }

  onEnemyKilled(enemy) {
    this.score.addKill(enemy.stats.score);
    if (enemy.stats.isBoss) this.dropBossReward(enemy);
    else this.dropCoins(enemy);
    this.particles.burst(enemy.x, 0.6, enemy.z, enemy.stats.isCursed ? 'magic' : 'bone', 8);
    playSound('kill');
  }

  dropCoins({ x, z, stats }) {
    const isLucky = Math.random() < PERKS.luck.chance * this.perks.getLevel('luck');
    this.coins.drop(x, z, stats.coins * (isLucky ? 2 : 1));
  }

  dropBossReward({ x, z }) {
    const reward = getBossReward(this.waves.number);
    this.coins.drop(x, z, reward, { maxMeshes: COIN.BOSS_MESHES, spread: COIN.BOSS_SPREAD });
    this.particles.burst(x, 1.5, z, 'gold', 30);
    this.overlay.showText(x, 3, z, translate('bossReward', { coins: reward }), 'reward');
  }

  onWaveStarted() {
    const { bosses, number: wave } = this.waves;
    const messages = ['waveStart', 'bossWave', 'bossesWave'];
    this.ui.showBanner(translate(messages[bosses.length], { wave }));
    if (bosses.length > 0) playSound('boss');
  }

  onWaveCleared() {
    const { bosses, number: wave } = this.waves;
    const isBossWave = bosses.length > 0;
    const bonus = WAVE.SCORE_BONUS * wave;
    this.score.addBonus(bonus);
    this.coins.collectAll(isBossWave ? COIN.BOSS_COLLECT_DELAY : 0);
    this.hero.heal();
    this.healGate(this.gate.maxHealth * PERKS.autoRepair.share * this.perks.getLevel('autoRepair'));
    // On boss waves the reward is already in the middle of the screen.
    if (!isBossWave) this.ui.showBanner(translate('waveCleared', { score: bonus }));
    if (wave % WAVE.PERK_EVERY === 0) this.perkDelay = isBossWave ? WAVE.PERK_DELAY_AFTER_BOSS : WAVE.PERK_DELAY;
  }

  offerPerks() {
    const choices = this.perks.drawChoices({ hasTowers: this.towers.hasTowers });
    if (choices.length === 0) return;
    this.openChoice({
      title: translate('perkTitle', { wave: this.waves.number }),
      subtitle: translate('choosePerk'),
      options: choices.map(({ id, nextLevel }) => ({
        id,
        name: translate(`perks.${id}.name`),
        isNew: nextLevel === 1,
        tag: nextLevel === 1 ? translate('newPerk') : translate('level', { level: nextLevel }),
        text: translate(`perks.${id}.levels.${nextLevel - 1}`),
      })),
      onChoose: (id) => this.perks.add(id),
    });
  }

  offerSpecialization(towerId) {
    this.openChoice({
      title: translate('specializationTitle', { level: TOWER.SPECIALIZATION_LEVEL }),
      subtitle: translate('chooseSpecialization'),
      options: Object.keys(TOWER_SPECIALIZATIONS).map((id) => ({
        id,
        name: translate(`specializations.${id}.name`),
        isNew: true,
        tag: translate(`specializations.${id}.tag`),
        text: translate(`specializations.${id}.text`),
      })),
      onChoose: (id) => {
        this.towers.specialize(towerId, id);
        this.shop.drawAll();
      },
    });
  }

  /** Stops the game until the player picks one of the options. */
  openChoice({ onChoose, ...dialog }) {
    this.state = 'choosing';
    this.input.setEnabled(false);
    this.ui.chooseCard({
      ...dialog,
      onChoose: (id) => {
        onChoose(id);
        this.refreshPanel();
        playSound('upgrade');
        this.state = 'playing';
        this.input.setEnabled(true);
      },
    });
  }

  /** @param {'gate' | 'hero'} cause */
  end(cause) {
    this.state = 'menu';
    this.input.setEnabled(false);
    this.stage.gate.visible = cause !== 'gate';
    this.overlay.setVisible(false);
    this.rangeIndicator.hide();
    this.ui.updateTileCard(null);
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
  new InfoDialog().connectButtons();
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
