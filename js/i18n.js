import { STORAGE_KEYS } from './config.js';
import { readStorage, writeStorage } from './storage.js';

const DEFAULT_LANGUAGE = 'en';

const TRANSLATIONS = {
  en: {
    loading: 'Loading… {percent}%',
    loadError: 'The game could not load. Check your connection and make sure you opened it through a local server.',
    play: 'Play',
    playAgain: 'Play again',
    help: 'Drag to move, or use WASD or the arrow keys. You shoot on your own. Collect coins and stand on a tile to buy.',
    gameOverTitle: 'The gate fell',
    gameOverText: 'You reached wave {wave} and defeated {kills} skeletons.',
    best: 'Best score: {score}',
    finalScore: 'Score: {score} · Best: {best}',
    newBest: 'New best score: {score}!',
    gate: 'Gate {health}',
    waveShort: 'Wave {wave}',
    waveStart: 'Wave {wave}',
    bossWave: 'Wave {wave}: the boss!',
    waveCleared: 'Wave cleared! +{score}',
    choosePerk: 'Choose an upgrade',
    level: 'Level {level}',
    max: 'Max',
    pads: { towerLeft: 'Tower', towerRight: 'Tower', damage: 'Damage', fireRate: 'Speed', magnet: 'Magnet', repair: 'Repair' },
    perks: {
      doubleArrow: ['Double arrow', 'Shoot one more arrow with every shot.'],
      piercing: ['Piercing arrow', 'Your arrows jump to one more nearby enemy.'],
      critical: ['Critical hit', '+15% chance to deal 2.5 times the damage.'],
      ice: ['Ice arrow', 'Your arrows slow enemies down.'],
      boots: ['Swift boots', 'Move 15% faster.'],
      luck: ['Lucky coins', '+25% chance to get double coins.'],
      towerSpeed: ['Faster towers', 'Towers shoot 25% faster.'],
      autoRepair: ['Night carpenter', 'The gate recovers 20% after each wave.'],
    },
  },
  es: {
    loading: 'Cargando… {percent}%',
    loadError: 'No se pudo cargar el juego. Revisa tu conexión y que lo abriste desde un servidor local.',
    play: 'Jugar',
    playAgain: 'Jugar otra vez',
    help: 'Arrastra para moverte, o usa WASD o las flechas. Disparas solo. Recoge monedas y párate en una casilla para comprar.',
    gameOverTitle: 'Cayó la puerta',
    gameOverText: 'Llegaste a la oleada {wave} y derrotaste a {kills} esqueletos.',
    best: 'Récord: {score}',
    finalScore: 'Puntos: {score} · Récord: {best}',
    newBest: '¡Nuevo récord: {score}!',
    gate: 'Puerta {health}',
    waveShort: 'Oleada {wave}',
    waveStart: 'Oleada {wave}',
    bossWave: 'Oleada {wave}: ¡el jefe!',
    waveCleared: '¡Oleada superada! +{score}',
    choosePerk: 'Elige una mejora',
    level: 'Nivel {level}',
    max: 'Máx.',
    pads: { towerLeft: 'Torre', towerRight: 'Torre', damage: 'Daño', fireRate: 'Rapidez', magnet: 'Imán', repair: 'Reparar' },
    perks: {
      doubleArrow: ['Flecha doble', 'Lanzas una flecha más en cada disparo.'],
      piercing: ['Flecha perforante', 'Tus flechas saltan a un enemigo cercano más.'],
      critical: ['Golpe crítico', '+15% de probabilidad de hacer 2.5 veces el daño.'],
      ice: ['Flecha de hielo', 'Tus flechas ralentizan a los enemigos.'],
      boots: ['Botas veloces', 'Te mueves 15% más rápido.'],
      luck: ['Monedas de la suerte', '+25% de probabilidad de monedas dobles.'],
      towerSpeed: ['Torres más rápidas', 'Las torres disparan 25% más rápido.'],
      autoRepair: ['Carpintero nocturno', 'La puerta recupera 20% tras cada oleada.'],
    },
  },
};

const listeners = new Set();
let currentLanguage = detectLanguage();

function detectLanguage() {
  const saved = readStorage(STORAGE_KEYS.LANGUAGE);
  if (saved in TRANSLATIONS) return saved;
  const browserLanguage = navigator.language.slice(0, 2);
  return browserLanguage in TRANSLATIONS ? browserLanguage : DEFAULT_LANGUAGE;
}

export function getLanguage() {
  return currentLanguage;
}

export function setLanguage(language) {
  if (!(language in TRANSLATIONS)) return;
  currentLanguage = language;
  writeStorage(STORAGE_KEYS.LANGUAGE, language);
  listeners.forEach((listener) => listener());
}

export function onLanguageChange(listener) {
  listeners.add(listener);
}

/**
 * Returns a text in the current language.
 * @param {string} key Dot path, such as "pads.damage".
 * @param {Object} [params] Values for the {placeholders}.
 */
export function translate(key, params = {}) {
  const text = key.split('.').reduce((node, part) => node?.[part], TRANSLATIONS[currentLanguage]);
  if (typeof text !== 'string') return text ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match);
}
