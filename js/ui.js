import { getLanguage, onLanguageChange, setLanguage, translate } from './i18n.js';

const BANNER_MILLISECONDS = 1800;
const getElement = (id) => document.getElementById(id);

/** Everything drawn with HTML on top of the 3D canvas. */
export class UserInterface {
  constructor() {
    this.hud = getElement('hud');
    this.menu = getElement('menu');
    this.playButton = getElement('play-button');
    this.banner = getElement('banner');
    this.perkDialog = getElement('perk-dialog');
    this.bannerTimer = 0;
    /** Redraws the visible menu; replaced each time the menu changes. */
    this.renderMenu = () => {};
    this.lastStatus = null;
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
    this.renderMenu();
    if (this.lastStatus) this.updateHud(this.lastStatus);
  }

  onPlay(handler) {
    this.playButton.addEventListener('click', handler);
  }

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
      title: 'Hold the Fence', text: translate('help'), button: translate('loading', { percent }), ready: false,
    }));
  }

  showLoadError() {
    this.showMenu(() => this.setMenu({
      title: 'Hold the Fence', text: translate('loadError'), button: translate('play'), ready: false,
    }));
  }

  showStart(bestScore) {
    this.showMenu(() => this.setMenu({
      title: 'Hold the Fence',
      text: translate('help'),
      score: bestScore ? translate('best', { score: bestScore }) : '',
      button: translate('play'),
    }));
  }

  showGameOver({ wave, kills, score, best, isNewBest }) {
    this.showMenu(() => this.setMenu({
      title: translate('gameOverTitle'),
      text: translate('gameOverText', { wave, kills }),
      score: isNewBest ? translate('newBest', { score }) : translate('finalScore', { score, best }),
      button: translate('playAgain'),
    }));
  }

  showGame() {
    this.menu.hidden = true;
    this.hud.hidden = false;
    this.playButton.blur();
  }

  updateHud(status) {
    this.lastStatus = status;
    const { coins, gateHealth, gateMaxHealth, wave, score } = status;
    const health = Math.max(0, Math.ceil(gateHealth));
    getElement('hud-coins').textContent = coins;
    getElement('hud-gate').textContent = translate('gate', { health });
    getElement('hud-gate-fill').style.width = `${Math.max(0, gateHealth / gateMaxHealth) * 100}%`;
    getElement('hud-wave').textContent = translate('waveShort', { wave: Math.max(1, wave) });
    getElement('hud-score').textContent = score;
  }

  showBanner(text) {
    this.banner.textContent = text;
    this.banner.classList.add('visible');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('visible'), BANNER_MILLISECONDS);
  }

  /** Shows the perk cards and calls onChoose with the selected id. */
  choosePerk(perks, onChoose) {
    getElement('perk-title').textContent = translate('choosePerk');
    const cards = perks.map(({ id, nextLevel }) => {
      const [name, description] = translate(`perks.${id}`);
      const card = document.createElement('button');
      const title = document.createElement('strong');
      const details = document.createElement('span');
      card.type = 'button';
      card.className = 'perk-card';
      title.textContent = nextLevel > 1 ? `${name} · ${translate('level', { level: nextLevel })}` : name;
      details.textContent = description;
      card.append(title, details);
      card.addEventListener('click', () => {
        this.perkDialog.hidden = true;
        onChoose(id);
      });
      return card;
    });
    getElement('perk-options').replaceChildren(...cards);
    this.perkDialog.hidden = false;
    cards[0].focus({ preventScroll: true });
  }
}
