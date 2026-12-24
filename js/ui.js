import { WAVE } from './config.js';
import { getLanguage, onLanguageChange, setLanguage, translate } from './i18n.js';

const GAME_TITLE = 'Hold the Fence';
const BANNER_MILLISECONDS = 1800;
const DAMAGE_FLASH_MILLISECONDS = 450;
const getElement = (id) => document.getElementById(id);

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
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
    this.perkDialog = getElement('perk-dialog');
    this.panel = getElement('panel');
    this.pauseButton = getElement('pause-button');
    this.bossList = getElement('boss-list');
    this.hearts = [...document.querySelectorAll('#hearts svg')];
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
    onLanguageChange(() => this.refreshLanguage());
    this.refreshLanguage();
  }

  refreshLanguage() {
    document.documentElement.lang = getLanguage();
    for (const button of this.languageButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.language === getLanguage()));
    }
    getElement('panel-hero-title').textContent = translate('heroPanel');
    getElement('panel-perk-title').textContent = translate('perkPanel');
    getElement('resume-button').textContent = translate('resume');
    this.pauseButton.setAttribute('aria-label', translate('pauseLabel'));
    this.renderMenu();
    if (this.lastStatus) this.updateHud(this.lastStatus);
    if (this.lastBuild) this.updatePanel(this.lastBuild);
  }

  onPlay(handler) {
    this.playButton.addEventListener('click', handler);
  }

  onTogglePause(handler) {
    this.pauseButton.addEventListener('click', handler);
    getElement('resume-button').addEventListener('click', handler);
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape' || event.code === 'KeyP') handler();
    });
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
    if (isPaused) getElement('resume-button').focus({ preventScroll: true });
    else document.activeElement.blur();
  }

  /* ---------- HUD ---------- */

  formatNumber(value) {
    return value.toLocaleString(getLanguage() === 'es' ? 'es-PA' : 'en-US');
  }

  updateHud(status) {
    this.lastStatus = status;
    const { coins, lives, respawnSeconds, wave, nextPerkWave, clearedCount, score } = status;
    getElement('hud-coins').textContent = coins;
    getElement('hud-wave').textContent = translate('waveShort', { wave: Math.max(1, wave) });
    getElement('hud-score').textContent = this.formatNumber(score);
    getElement('next-perk').textContent = translate('nextPerk', { wave: nextPerkWave });
    getElement('hearts').setAttribute('aria-label', translate('livesLabel', { lives }));
    this.hearts.forEach((heart, index) => heart.classList.toggle('lost', index >= lives));
    this.wavePips.forEach((pip, index) => pip.classList.toggle('done', index < clearedCount % WAVE.PERK_EVERY));
    getElement('respawn').textContent = respawnSeconds > 0
      ? translate('respawn', { seconds: Math.ceil(respawnSeconds) }) : '';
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
    root.append(createElement('span', '', translate(`enemies.${boss.type}.name`)), track);
    this.bossList.append(root);
    return { root, fill };
  }

  updatePanel(build) {
    this.lastBuild = build;
    const { damage, shotsPerSecond, arrowsPerShot, perkLevels } = build;
    const stats = [
      ['statDamage', damage.toFixed(1)], ['statFireRate', shotsPerSecond.toFixed(1)], ['statArrows', arrowsPerShot],
    ];
    getElement('panel-stats').replaceChildren(...stats.map(([key, value]) => {
      const row = document.createElement('div');
      row.append(createElement('dt', '', translate(key)), createElement('dd', '', value));
      return row;
    }));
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

  /* ---------- Messages ---------- */

  showBanner(text) {
    this.banner.textContent = text;
    this.banner.classList.add('visible');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('visible'), BANNER_MILLISECONDS);
  }

  showNotice(title, text) {
    getElement('notice-title').textContent = title;
    getElement('notice-text').textContent = text;
    this.notice.hidden = false;
  }

  hideNotice() {
    this.notice.hidden = true;
  }

  flashDamage() {
    getElement('damage-flash').animate([{ opacity: 0.9 }, { opacity: 0 }], DAMAGE_FLASH_MILLISECONDS);
  }

  /** Shows the perk cards and calls onChoose with the selected id. */
  choosePerk(wave, perks, onChoose) {
    getElement('perk-title').textContent = translate('perkTitle', { wave });
    getElement('perk-subtitle').textContent = translate('choosePerk');
    const cards = perks.map(({ id, nextLevel }) => {
      const isNew = nextLevel === 1;
      const card = createElement('button', 'perk-card', '');
      card.type = 'button';
      card.append(
        createElement('strong', '', translate(`perks.${id}.name`)),
        createElement('em', isNew ? 'new' : '', isNew ? translate('newPerk') : translate('level', { level: nextLevel })),
        createElement('span', '', translate(`perks.${id}.levels.${nextLevel - 1}`)),
      );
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
}
