import { isSoundEnabled, playSound, setSoundEnabled } from './audio.js';
import { HERO, WAVE } from './config.js';
import { getLanguage, onLanguageChange, setLanguage, translate } from './i18n.js';

const GAME_TITLE = 'Hold the Fence';
const BANNER_MILLISECONDS = 1800;
const DAMAGE_FLASH_MILLISECONDS = 450;
const TOUCH_SCREEN = window.matchMedia('(hover: none) and (pointer: coarse)');
const getElement = (id) => document.getElementById(id);

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

const HEART_ICON = '<svg><use href="#heart-shape"/></svg>';

/** A big heart made of an empty outline and two halves that can split apart. */
function createBigHeart() {
  const heart = createElement('span', 'big-heart', '');
  heart.innerHTML = HEART_ICON.repeat(3);
  const [outline, leftHalf, rightHalf] = heart.children;
  outline.classList.add('outline');
  leftHalf.classList.add('half', 'left');
  rightHalf.classList.add('half', 'right');
  return heart;
}

/** Fixed HTML interface: HUD, side panel, notices, menus and dialogs. */
export class UserInterface {
  constructor() {
    this.body = document.body;
    this.hud = getElement('hud');
    this.menu = getElement('menu');
    this.playButton = getElement('play-button');
    this.banner = getElement('banner');
    this.notice = getElement('notice');
    this.moveHint = getElement('move-hint');
    this.perkDialog = getElement('perk-dialog');
    this.panel = getElement('panel');
    this.pauseButton = getElement('pause-button');
    this.bossList = getElement('boss-list');
    this.hearts = [...document.querySelectorAll('#hearts svg')];
    this.lifeLost = getElement('life-lost');
    this.bigHearts = Array.from({ length: HERO.LIVES }, createBigHeart);
    getElement('life-lost-hearts').replaceChildren(...this.bigHearts);
    this.tileCard = getElement('tile-card');
    this.nextEvent = getElement('next-event');
    this.tileCardKey = '';
    this.pauseActions = getElement('pause-actions');
    this.restartConfirm = getElement('restart-confirm');
    this.soundButton = getElement('sound-button');
    this.wavePips = Array.from({ length: WAVE.PERK_EVERY }, () => document.createElement('i'));
    getElement('perk-pips').replaceChildren(...this.wavePips);
    this.bossBars = new Map();
    this.bannerTimer = 0;
    this.lastStatus = null;
    this.lastBuild = null;
    /** Redraws the visible menu; replaced each time the menu changes. */
    this.renderMenu = () => {};
    this.languageButtons = [...document.querySelectorAll('[data-language]')];

    for (const button of this.languageButtons) {
      button.addEventListener('click', () => setLanguage(button.dataset.language));
    }
    this.soundButton.addEventListener('click', () => this.toggleSound());
    onLanguageChange(() => this.refreshLanguage());
    this.refreshLanguage();
  }

  refreshLanguage() {
    document.documentElement.lang = getLanguage();
    for (const button of this.languageButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.language === getLanguage()));
    }
    getElement('panel-hero-title').textContent = translate('heroPanel');
    getElement('panel-tower-title').textContent = translate('towerPanel');
    getElement('panel-perk-title').textContent = translate('perkPanel');
    getElement('resume-button').textContent = translate('resume');
    getElement('restart-button').textContent = translate('restart');
    this.refreshSoundButton();
    getElement('confirm-restart-button').textContent = translate('confirmRestart');
    getElement('cancel-restart-button').textContent = translate('cancel');
    this.pauseButton.setAttribute('aria-label', translate('pauseLabel'));
    this.renderMenu();
    if (this.lastStatus) this.updateHud(this.lastStatus);
    if (this.lastBuild) this.updatePanel(this.lastBuild);
    for (const [boss, bar] of this.bossBars) bar.name.textContent = translate(`enemies.${boss.type}.name`);
  }

  refreshSoundButton() {
    this.soundButton.textContent = translate(isSoundEnabled() ? 'soundOn' : 'soundOff');
  }

  toggleSound() {
    setSoundEnabled(!isSoundEnabled());
    this.refreshSoundButton();
    // Only heard when it was just turned on.
    playSound('upgrade');
  }

  onPlay(handler) {
    this.playButton.addEventListener('click', handler);
  }

  onTogglePause(handler) {
    this.pauseButton.addEventListener('click', handler);
    getElement('resume-button').addEventListener('click', handler);
    window.addEventListener('keydown', (event) => {
      // An open window uses Escape to close itself.
      if (document.querySelector('dialog[open]')) return;
      if (event.code === 'Escape' || event.code === 'KeyP') handler();
    });
  }

  /** Restarting throws the run away, so it always asks first. */
  onRestart(handler) {
    getElement('restart-button').addEventListener('click', () => this.setRestartConfirm(true));
    getElement('cancel-restart-button').addEventListener('click', () => this.setRestartConfirm(false));
    getElement('confirm-restart-button').addEventListener('click', handler);
  }

  setRestartConfirm(isOpen) {
    this.restartConfirm.hidden = !isOpen;
    this.pauseActions.hidden = isOpen;
    getElement(isOpen ? 'cancel-restart-button' : 'resume-button').focus({ preventScroll: true });
  }

  /* ---------- Menus ---------- */

  setMenu({ title, text, score = '', button, ready = true }) {
    getElement('menu-title').textContent = title;
    getElement('menu-text').textContent = text;
    getElement('menu-score').textContent = score;
    this.playButton.textContent = button;
    this.playButton.disabled = !ready;
  }

  showMenu(renderMenu) {
    this.renderMenu = renderMenu;
    this.renderMenu();
    this.menu.hidden = false;
  }

  showLoading(percent) {
    this.showMenu(() => this.setMenu({
      title: GAME_TITLE, text: translate('story'), button: translate('loading', { percent }), ready: false,
    }));
  }

  showLoadError() {
    this.showMenu(() => this.setMenu({
      title: GAME_TITLE, text: translate('loadError'), button: translate('play'), ready: false,
    }));
  }

  showStart(bestScore) {
    this.showMenu(() => this.setMenu({
      title: GAME_TITLE,
      text: `${translate('story')} ${translate('help')}`,
      score: bestScore ? translate('best', { score: this.formatNumber(bestScore) }) : '',
      button: translate('play'),
    }));
  }

  /** @param {{ cause: 'gate' | 'hero' }} result */
  showGameOver({ cause, wave, kills, score, best, isNewBest }) {
    this.showMenu(() => {
      const scores = { score: this.formatNumber(score), best: this.formatNumber(best) };
      this.setMenu({
        title: translate(cause === 'hero' ? 'heroFellTitle' : 'gateFellTitle'),
        text: translate('gameOverText', { wave, kills }),
        score: translate(isNewBest ? 'newBest' : 'finalScore', scores),
        button: translate('playAgain'),
      });
    });
  }

  showGame() {
    this.menu.hidden = true;
    this.hud.hidden = false;
    this.panel.hidden = false;
    this.playButton.blur();
  }

  setPaused(isPaused) {
    this.body.classList.toggle('paused', isPaused);
    this.pauseButton.setAttribute('aria-expanded', String(isPaused));
    this.setRestartConfirm(false);
    if (!isPaused) document.activeElement.blur();
  }

  /* ---------- HUD ---------- */

  formatNumber(value) {
    return value.toLocaleString(getLanguage() === 'es' ? 'es-PA' : 'en-US');
  }

  updateHud(status) {
    this.lastStatus = status;
    const { coins, lives, wave, nextPerkWave, nextWaveSeconds, clearedCount, score } = status;
    getElement('hud-coins').textContent = coins;
    getElement('hud-wave').textContent = translate('waveShort', { wave: Math.max(1, wave) });
    getElement('hud-score').textContent = this.formatNumber(score);
    const isCountingDown = nextWaveSeconds > 0;
    this.nextEvent.classList.toggle('countdown', isCountingDown);
    this.nextEvent.textContent = isCountingDown
      ? translate('nextWave', { seconds: Math.ceil(nextWaveSeconds) })
      : translate('nextPerk', { wave: nextPerkWave });
    getElement('hearts').setAttribute('aria-label', translate('livesLabel', { lives }));
    this.hearts.forEach((heart, index) => heart.classList.toggle('lost', index >= lives));
    this.wavePips.forEach((pip, index) => pip.classList.toggle('done', index < clearedCount % WAVE.PERK_EVERY));
    getElement('restart-question').textContent = translate('restartQuestion', { wave: Math.max(1, wave) });
    this.updateLifeLost(status);
  }

  /** Big hearts in the middle of the screen while the hero is down. */
  updateLifeLost({ lives, downSeconds }) {
    const isDown = downSeconds > 0;
    if (isDown && this.lifeLost.hidden) this.startLifeLost(lives);
    this.lifeLost.hidden = !isDown;
    this.body.classList.toggle('hero-down', isDown);
    if (!isDown) return;
    let text = '';
    if (lives > 0) text = lives === 1 ? translate('lastLife') : translate('livesLeft', { lives });
    getElement('life-lost-text').textContent = text;
    getElement('respawn').textContent = lives > 0 ? translate('respawn', { seconds: Math.ceil(downSeconds) }) : '';
  }

  startLifeLost(lives) {
    this.lifeLost.classList.toggle('last-life', lives === 1);
    this.bigHearts.forEach((heart, index) => {
      heart.classList.toggle('breaking', index === lives);
      heart.classList.toggle('lost', index > lives);
    });
  }

  updateBosses(bosses) {
    for (const [boss, bar] of this.bossBars) {
      if (bosses.includes(boss)) continue;
      bar.root.remove();
      this.bossBars.delete(boss);
    }
    for (const boss of bosses) {
      if (!this.bossBars.has(boss)) this.bossBars.set(boss, this.createBossBar(boss));
      this.bossBars.get(boss).fill.style.width = `${Math.max(0, boss.health / boss.maxHealth) * 100}%`;
    }
    // Leaves room for the boss bars on small screens.
    this.body.classList.toggle('has-boss', bosses.length > 0);
  }

  createBossBar(boss) {
    const root = createElement('div', 'boss-bar', '');
    const track = createElement('i', '', '');
    const fill = createElement('b', '', '');
    track.append(fill);
    const name = createElement('span', '', translate(`enemies.${boss.type}.name`));
    root.append(name, track);
    this.bossList.append(root);
    return { root, name, fill };
  }

  updatePanel(build) {
    this.lastBuild = build;
    const { damage, shotsPerSecond, arrowsPerShot, towers, perkLevels } = build;
    this.renderStats('panel-stats', [
      [translate('statDamage'), damage.toFixed(1)],
      [translate('statFireRate'), shotsPerSecond.toFixed(1)],
      [translate('statArrows'), arrowsPerShot],
    ]);
    getElement('panel-tower-title').hidden = towers.length === 0;
    this.renderStats('panel-towers', towers.map((tower) => [
      `${translate(tower.nameKey)} · ${translate('levelShort', { level: tower.level })}`,
      translate('towerSummary', { damage: tower.damage.toFixed(1), rate: tower.shotsPerSecond.toFixed(1) }),
    ]));
    const perks = Object.entries(perkLevels).map(([id, level]) => {
      const row = document.createElement('li');
      row.append(
        createElement('span', '', translate(`perks.${id}.name`)),
        createElement('b', '', translate('levelShort', { level })),
      );
      return row;
    });
    if (perks.length === 0) perks.push(createElement('li', 'empty', translate('noPerks')));
    getElement('panel-perks').replaceChildren(...perks);
  }

  renderStats(listId, rows) {
    getElement(listId).replaceChildren(...rows.map(([label, value]) => {
      const row = document.createElement('div');
      row.append(createElement('dt', '', label), createElement('dd', '', value));
      return row;
    }));
  }

  /* ---------- Messages ---------- */

  showBanner(text) {
    this.banner.textContent = text;
    this.banner.classList.add('visible');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('visible'), BANNER_MILLISECONDS);
  }

  /** First-run hint in the middle of the screen, with the controls of this device. */
  showMoveHint() {
    const control = TOUCH_SCREEN.matches ? 'touch' : 'keyboard';
    this.notice.hidden = true;
    this.moveHint.dataset.control = control;
    getElement('move-hint-text').textContent = translate(`tutorial.move.${control}`);
    this.moveHint.hidden = false;
  }

  showNotice(title, text) {
    this.moveHint.hidden = true;
    getElement('notice-title').textContent = title;
    getElement('notice-text').textContent = text;
    this.notice.hidden = false;
  }

  hideNotice() {
    this.notice.hidden = true;
    this.moveHint.hidden = true;
  }

  flashDamage() {
    getElement('damage-flash').animate([{ opacity: 0.9 }, { opacity: 0 }], DAMAGE_FLASH_MILLISECONDS);
  }

  /**
   * Shows a dialog with one card per option and calls onChoose with the selected id.
   * @param {{ title: string, subtitle: string, onChoose: (id: string) => void,
   *   options: { id: string, name: string, tag: string, isNew: boolean, text: string }[] }} dialog
   */
  chooseCard({ title, subtitle, options, onChoose }) {
    getElement('perk-title').textContent = title;
    getElement('perk-subtitle').textContent = subtitle;
    const cards = options.map(({ id, name, tag, isNew, text }) => {
      const card = createElement('button', 'perk-card', '');
      card.type = 'button';
      card.append(createElement('strong', '', name), createElement('em', isNew ? 'new' : '', tag), createElement('span', '', text));
      card.addEventListener('click', () => {
        this.perkDialog.hidden = true;
        onChoose(id);
      });
      return card;
    });
    getElement('perk-options').replaceChildren(...cards);
    this.perkDialog.hidden = false;
    // Focus goes to the title, not to a card, so no option looks already chosen.
    getElement('perk-title').focus({ preventScroll: true });
  }

  /** Explains the tile under the hero. Pass null to hide it. */
  updateTileCard(tile) {
    this.tileCard.hidden = !tile;
    this.body.classList.toggle('on-tile', Boolean(tile));
    if (!tile) {
      this.tileCardKey = '';
      return;
    }
    // Runs every frame, so it only touches the page when something changed.
    const key = JSON.stringify(tile) + getLanguage();
    if (key === this.tileCardKey) return;
    this.tileCardKey = key;
    getElement('tile-title').textContent = tile.title;
    getElement('tile-text').textContent = tile.text;
    getElement('tile-changes').replaceChildren(...tile.changes.map(({ label, from, to }) => {
      const row = document.createElement('div');
      const value = from === null ? to : `${from} → ${to}`;
      row.append(createElement('dt', '', translate(`changes.${label}`)), createElement('dd', '', value));
      return row;
    }));
  }
}
