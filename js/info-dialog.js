import { HERO, WAVE } from './config.js';
import { onLanguageChange, translate } from './i18n.js';

const IMAGES_PATH = 'assets/images/';
const TABS = ['howTo', 'enemies', 'towers'];
const HOW_TO_TOPICS = ['goal', 'move', 'coins', 'shop', 'lives', 'waves'];
const HOW_TO_VALUES = {
  lives: HERO.LIVES, respawn: HERO.RESPAWN_SECONDS, perkEvery: WAVE.PERK_EVERY, bossEvery: WAVE.BOSS_EVERY,
};
/** Image of each enemy, in the order in which they appear. */
const ENEMY_IMAGES = {
  minion: 'minion',
  rogue: 'rogue',
  warrior: 'warrior',
  barbarian: 'barbarian',
  mage: 'mage',
  swarm: 'swarm',
  ranger: 'ranger',
  cursedMage: 'cursed-mage',
  clone: 'clone',
  giant: 'giant',
  boneKing: 'bone-king',
  knight: 'knight',
};
const SPECIALIZATIONS = ['heavy', 'arcane'];
const UPGRADE_TILES = ['damage', 'fireRate', 'range', 'gate'];

const getElement = (id) => document.getElementById(id);

function createLink(text, href) {
  const link = document.createElement('a');
  Object.assign(link, { href, target: '_blank', rel: 'noopener', textContent: text });
  return link;
}

/** @param {{ name: string, text: string | Node, image?: string }} row */
function createRow({ name, text, image }) {
  const row = document.createElement('div');
  row.className = image ? 'info-row with-image' : 'info-row';
  if (image) {
    const picture = document.createElement('img');
    Object.assign(picture, { src: `${IMAGES_PATH}${image}.webp`, alt: '', width: 84, height: 84 });
    row.append(picture);
  }
  const title = document.createElement('strong');
  title.textContent = name;
  const description = document.createElement('span');
  description.append(text);
  row.append(title, description);
  return row;
}

function createHowTo() {
  return HOW_TO_TOPICS.map((topic) => createRow({
    name: translate(`howTo.${topic}.name`), text: translate(`howTo.${topic}.text`, HOW_TO_VALUES),
  }));
}

function createEnemies() {
  return Object.entries(ENEMY_IMAGES).map(([type, image]) => createRow({
    name: translate(`enemies.${type}.name`), text: translate(`enemies.${type}.rule`), image,
  }));
}

function createTowers() {
  const title = document.createElement('h3');
  title.textContent = translate('towerGuide.title');
  return [
    createRow({ name: translate('towerGuide.basic'), text: translate('tiles.tower'), image: 'tower-basic' }),
    ...SPECIALIZATIONS.map((id) => createRow({
      name: translate(`specializations.${id}.name`), text: translate(`specializations.${id}.text`), image: `tower-${id}`,
    })),
    title,
    ...UPGRADE_TILES.map((id) => createRow({ name: translate(`pads.${id}`), text: translate(`tiles.${id}`) })),
  ];
}

function createCredits() {
  return [
    ['createdBy', createLink('Samuel Sáenz (Zaulem)', 'https://github.com/zaulem')],
    ['models', createLink('KayKit, Kay Lousberg (CC0)', 'https://www.kaylousberg.com')],
    ['engine', createLink('Three.js', 'https://threejs.org')],
    ['fonts', 'Grenze Gotisch, Fira Sans'],
    ['assistance', 'Claude'],
  ].map(([line, text]) => createRow({ name: translate(`creditLines.${line}`), text }));
}

const TAB_CONTENT = { howTo: createHowTo, enemies: createEnemies, towers: createTowers };

/** Window with the instructions or the credits. It opens from the menu and from the pause. */
export class InfoDialog {
  constructor() {
    this.dialog = getElement('info-dialog');
    this.content = getElement('info-content');
    this.tabList = getElement('info-tabs');
    this.closeButton = getElement('info-close');
    this.buttons = [...document.querySelectorAll('[data-info]')];
    this.tab = TABS[0];
  }

  connectButtons() {
    for (const button of this.buttons) button.addEventListener('click', () => this.open(button.dataset.info));
    this.closeButton.addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', (event) => {
      // The dialog itself is only hit when the click lands outside its content.
      if (event.target === this.dialog) this.dialog.close();
    });
    this.tabList.addEventListener('keydown', (event) => this.moveBetweenTabs(event));
    onLanguageChange(() => this.refreshLabels());
    this.refreshLabels();
  }

  refreshLabels() {
    for (const button of this.buttons) button.textContent = translate(button.dataset.info);
    this.closeButton.setAttribute('aria-label', translate('close'));
  }

  /** @param {'instructions' | 'credits'} view */
  open(view) {
    this.dialog.dataset.view = view;
    getElement('info-title').textContent = translate(view);
    if (view === 'credits') {
      this.tabList.replaceChildren();
      this.showContent(createCredits());
    } else {
      this.showTab(TABS[0]);
    }
    this.dialog.showModal();
    getElement('info-title').focus({ preventScroll: true });
  }

  showTab(tab) {
    this.tab = tab;
    this.tabList.replaceChildren(...TABS.map((id) => this.createTab(id)));
    this.showContent(TAB_CONTENT[tab]());
  }

  createTab(id) {
    const isSelected = id === this.tab;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = translate(`tabs.${id}`);
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(isSelected));
    button.tabIndex = isSelected ? 0 : -1;
    button.addEventListener('click', () => this.showTab(id));
    return button;
  }

  moveBetweenTabs({ key }) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (!step) return;
    this.showTab(TABS[(TABS.indexOf(this.tab) + step + TABS.length) % TABS.length]);
    this.tabList.querySelector('[aria-selected="true"]').focus();
  }

  showContent(nodes) {
    this.content.replaceChildren(...nodes);
    this.content.scrollTop = 0;
  }
}
