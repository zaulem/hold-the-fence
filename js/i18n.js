import { STORAGE_KEYS } from './config.js';
import { readStorage, writeStorage } from './storage.js';

const DEFAULT_LANGUAGE = 'en';

const TRANSLATIONS = {
  en: {
    loading: 'Loading… {percent}%',
    loadError: 'The game could not load. Check your connection and make sure you opened it through a local server.',
    play: 'Play',
    playAgain: 'Play again',
    resume: 'Resume',
    restart: 'Restart game',
    restartQuestion: 'Restart? You are on wave {wave}.',
    confirmRestart: 'Restart',
    cancel: 'Cancel',
    pauseLabel: 'Pause and upgrades',
    livesLabel: 'Lives: {lives}',
    story: 'The dead have risen, and this fence is all that stands between them and the village.',
    help: 'Drag to move, or use WASD or the arrow keys. You shoot on your own.',
    gateFellTitle: 'The gate fell',
    heroFellTitle: 'The hero fell',
    gameOverText: 'You reached wave {wave} and defeated {kills} enemies.',
    best: 'Best score: {score}',
    finalScore: 'Score: {score} · Best: {best}',
    newBest: 'New best score: {score}!',
    livesLeft: '{lives} lives left',
    lastLife: 'Last life!',
    respawn: 'Back in {seconds}',
    waveShort: 'Wave {wave}',
    waveStart: 'Wave {wave}',
    bossWave: 'Wave {wave}: the boss!',
    bossesWave: 'Wave {wave}: both bosses!',
    waveCleared: 'Wave cleared! +{score}',
    nextPerk: 'Upgrade after wave {wave}',
    nextWave: 'Next wave in {seconds}',
    perkTitle: 'Wave {wave} cleared!',
    choosePerk: 'Choose an upgrade',
    newPerk: 'New',
    level: 'Level {level}',
    levelShort: 'Lv. {level}',
    max: 'Max',
    heroPanel: 'Your hero',
    towerPanel: 'Your towers',
    towerSummary: '{damage} × {rate}/s',
    towerNames: { towerLeft: 'Left', towerRight: 'Right' },
    bossReward: '+{coins} coins',
    specializationTitle: 'Level {level} tower!',
    chooseSpecialization: 'Choose its specialization. It cannot be changed.',
    specializations: {
      heavy: { name: 'Heavy ballista', tag: 'Bosses and warriors', text: 'Hits much harder and ignores armor, but shoots slowly.' },
      arcane: { name: 'Arcane tower', tag: 'Groups', text: 'Its magic explodes and also hurts nearby enemies.' },
    },
    changes: { damage: 'Damage', fireRate: 'Shots per second', towerRange: 'Tower range', gateHealth: 'Full health' },
    tiles: {
      tower: 'Shoots on its own. At level 5 you choose its specialization.',
      heavy: 'Ignores armor. Good against warriors and bosses.',
      arcane: 'Explodes and hurts groups.',
      damage: 'Your arrows hit harder.',
      fireRate: 'You shoot faster.',
      range: 'Your towers shoot from farther away.',
      gate: 'Makes the gate stronger and repairs 40% of it.',
      maxed: 'This tile is at its maximum level.',
    },
    perkPanel: 'Your upgrades',
    noPerks: 'The first one comes after wave 5.',
    statDamage: 'Damage per arrow',
    statFireRate: 'Shots per second',
    statArrows: 'Arrows per shot',
    newEnemy: 'New enemy',
    newBoss: 'New boss',
    tutorial: {
      move: 'Drag anywhere to move, or use WASD or the arrow keys.',
      coins: 'Enemies drop coins. Leave through the gate to grab them, but do not let them touch you.',
      shop: 'Stand on a tile inside the base to buy an upgrade.',
    },
    enemies: {
      rogue: { name: 'Rogue', rule: 'Little health, but very fast.' },
      warrior: { name: 'Warrior', rule: 'Its armor blocks part of the damage. You need stronger arrows.' },
      mage: { name: 'Mage', rule: 'Summons two skeletons when it dies.' },
      swarm: { name: 'Swarm', rule: 'Five small, fast skeletons that arrive together.' },
      barbarian: { name: 'Cursed barbarian', rule: 'After losing half its health, it goes into a rage and runs faster.' },
      ranger: { name: 'Cursed archer', rule: 'Shoots the gate from afar. If you go out, it shoots you.' },
      cursedMage: { name: 'Cursed mage', rule: 'Heals nearby enemies. Take it down first.' },
      clone: { name: 'Cursed clone', rule: 'Hunts you if you leave the fence. If you stay in, it goes for the gate.' },
      giant: { name: 'Giant', rule: 'Slow, with triple health. It drops triple coins.' },
      boneKing: { name: 'Bone King', rule: 'Slow, but two of its hits cost you a life.' },
      knight: { name: 'Cursed knight', rule: 'Lasts longer than the Bone King and hits the gate harder.' },
    },
    pads: { towerLeft: 'Tower', towerRight: 'Tower', heavy: 'Heavy', arcane: 'Arcane', damage: 'Damage', fireRate: 'Speed', range: 'Range', gate: 'Gate' },
    // The first text explains the upgrade; the next ones show what changes at that level.
    perks: {
      extraArrow: { name: 'Extra arrow', levels: ['You shoot 2 arrows at once.', 'Arrows per shot: 2 → 3'] },
      bounce: { name: 'Bouncing arrow', levels: ['On hit, your arrow jumps to 1 nearby enemy.', 'Bounces: 1 → 2', 'Bounces: 2 → 3'] },
      critical: { name: 'Critical hit', levels: ['15% of your arrows deal 2.5 times the damage.', 'Chance: 15% → 30%', 'Chance: 30% → 45%', 'Chance: 45% → 60%'] },
      ice: { name: 'Ice arrow', levels: ['Your arrows slow enemies by 18% for 1.5 seconds.', 'Slowdown: 18% → 36%', 'Slowdown: 36% → 54%'] },
      boots: { name: 'Swift boots', levels: ['You move 15% faster.', 'Extra speed: 15% → 30%', 'Extra speed: 30% → 45%'] },
      luck: { name: 'Lucky coins', levels: ['25% of enemies drop double coins.', 'Chance: 25% → 50%', 'Chance: 50% → 75%'] },
      towerSpeed: { name: 'Faster towers', levels: ['Your towers shoot 25% faster.', 'Extra speed: 25% → 50%', 'Extra speed: 50% → 75%', 'Extra speed: 75% → 100%'] },
      autoRepair: { name: 'Night carpenter', levels: ['The gate recovers 20% of its health after each wave.', 'Repair: 20% → 40%', 'Repair: 40% → 60%'] },
    },
  },
  es: {
    loading: 'Cargando… {percent}%',
    loadError: 'No se pudo cargar el juego. Revisa tu conexión y que lo abriste desde un servidor local.',
    play: 'Jugar',
    playAgain: 'Jugar otra vez',
    resume: 'Continuar',
    restart: 'Reiniciar partida',
    restartQuestion: '¿Reiniciar? Vas por la oleada {wave}.',
    confirmRestart: 'Reiniciar',
    cancel: 'Cancelar',
    pauseLabel: 'Pausa y mejoras',
    livesLabel: 'Vidas: {lives}',
    story: 'Los muertos se levantaron y esta cerca es lo único que los separa del pueblo.',
    help: 'Arrastra para moverte, o usa WASD o las flechas. Disparas solo.',
    gateFellTitle: 'Cayó la puerta',
    heroFellTitle: 'Cayó el héroe',
    gameOverText: 'Llegaste a la oleada {wave} y derrotaste a {kills} enemigos.',
    best: 'Récord: {score}',
    finalScore: 'Puntos: {score} · Récord: {best}',
    newBest: '¡Nuevo récord: {score}!',
    livesLeft: 'Te quedan {lives} vidas',
    lastLife: '¡Última vida!',
    respawn: 'Vuelves en {seconds}',
    waveShort: 'Oleada {wave}',
    waveStart: 'Oleada {wave}',
    bossWave: 'Oleada {wave}: ¡el jefe!',
    bossesWave: 'Oleada {wave}: ¡los dos jefes!',
    waveCleared: '¡Oleada superada! +{score}',
    nextPerk: 'Mejora al terminar la oleada {wave}',
    nextWave: 'Siguiente oleada en {seconds}',
    perkTitle: '¡Oleada {wave} superada!',
    choosePerk: 'Elige una mejora',
    newPerk: 'Nueva',
    level: 'Nivel {level}',
    levelShort: 'Nv. {level}',
    max: 'Máx.',
    heroPanel: 'Tu héroe',
    towerPanel: 'Tus torres',
    towerSummary: '{damage} × {rate}/s',
    towerNames: { towerLeft: 'Izquierda', towerRight: 'Derecha' },
    bossReward: '+{coins} monedas',
    specializationTitle: '¡Torre de nivel {level}!',
    chooseSpecialization: 'Elige su especialidad. No se puede cambiar.',
    specializations: {
      heavy: { name: 'Ballesta pesada', tag: 'Jefes y guerreros', text: 'Pega mucho más fuerte e ignora la armadura, pero dispara lento.' },
      arcane: { name: 'Torre arcana', tag: 'Grupos', text: 'Su magia explota y también daña a los enemigos cercanos.' },
    },
    changes: { damage: 'Daño', fireRate: 'Disparos por segundo', towerRange: 'Alcance de las torres', gateHealth: 'Vida máxima' },
    tiles: {
      tower: 'Dispara sola. En el nivel 5 eliges su especialidad.',
      heavy: 'Ignora la armadura. Buena contra guerreros y jefes.',
      arcane: 'Explota y daña a grupos.',
      damage: 'Tus flechas pegan más fuerte.',
      fireRate: 'Disparas más rápido.',
      range: 'Tus torres disparan desde más lejos.',
      gate: 'Refuerza la puerta y repara 40% de su vida.',
      maxed: 'Esta casilla ya está en su nivel máximo.',
    },
    perkPanel: 'Tus mejoras',
    noPerks: 'La primera llega al terminar la oleada 5.',
    statDamage: 'Daño por flecha',
    statFireRate: 'Disparos por segundo',
    statArrows: 'Flechas por disparo',
    newEnemy: 'Nuevo enemigo',
    newBoss: 'Nuevo jefe',
    tutorial: {
      move: 'Arrastra en cualquier parte para moverte, o usa WASD o las flechas.',
      coins: 'Los enemigos sueltan monedas. Sal por la puerta a recogerlas, pero no dejes que te toquen.',
      shop: 'Párate en una casilla dentro de la base para comprar una mejora.',
    },
    enemies: {
      rogue: { name: 'Pícaro', rule: 'Poca vida, pero muy rápido.' },
      warrior: { name: 'Guerrero', rule: 'Su armadura bloquea parte del daño. Necesitas flechas más fuertes.' },
      mage: { name: 'Mago', rule: 'Al morir, invoca a dos esqueletos.' },
      swarm: { name: 'Enjambre', rule: 'Cinco esqueletos pequeños y rápidos que llegan juntos.' },
      barbarian: { name: 'Bárbaro maldito', rule: 'Al perder media vida, se enfurece y corre más rápido.' },
      ranger: { name: 'Arquero maldito', rule: 'Dispara a la puerta desde lejos. Si sales, te dispara a ti.' },
      cursedMage: { name: 'Mago maldito', rule: 'Cura a los enemigos cercanos. Elimínalo primero.' },
      clone: { name: 'Clon maldito', rule: 'Si sales de la cerca, te persigue. Si te quedas adentro, va a la puerta.' },
      giant: { name: 'Gigante', rule: 'Lento, con el triple de vida. Suelta el triple de monedas.' },
      boneKing: { name: 'Rey de los huesos', rule: 'Lento, pero con dos golpes te quita una vida.' },
      knight: { name: 'Caballero maldito', rule: 'Aguanta más que el Rey y golpea más fuerte la puerta.' },
    },
    pads: { towerLeft: 'Torre', towerRight: 'Torre', heavy: 'Pesada', arcane: 'Arcana', damage: 'Daño', fireRate: 'Rapidez', range: 'Alcance', gate: 'Puerta' },
    perks: {
      extraArrow: { name: 'Flecha extra', levels: ['Disparas 2 flechas a la vez.', 'Flechas por disparo: 2 → 3'] },
      bounce: { name: 'Flecha rebotante', levels: ['Al impactar, tu flecha salta a 1 enemigo cercano.', 'Rebotes: 1 → 2', 'Rebotes: 2 → 3'] },
      critical: { name: 'Golpe crítico', levels: ['15% de tus flechas hacen 2.5 veces el daño.', 'Probabilidad: 15% → 30%', 'Probabilidad: 30% → 45%', 'Probabilidad: 45% → 60%'] },
      ice: { name: 'Flecha de hielo', levels: ['Tus flechas ralentizan 18% por 1.5 segundos.', 'Ralentización: 18% → 36%', 'Ralentización: 36% → 54%'] },
      boots: { name: 'Botas veloces', levels: ['Te mueves 15% más rápido.', 'Velocidad extra: 15% → 30%', 'Velocidad extra: 30% → 45%'] },
      luck: { name: 'Monedas de la suerte', levels: ['25% de los enemigos sueltan el doble de monedas.', 'Probabilidad: 25% → 50%', 'Probabilidad: 50% → 75%'] },
      towerSpeed: { name: 'Torres más rápidas', levels: ['Tus torres disparan 25% más rápido.', 'Rapidez extra: 25% → 50%', 'Rapidez extra: 50% → 75%', 'Rapidez extra: 75% → 100%'] },
      autoRepair: { name: 'Carpintero nocturno', levels: ['La puerta recupera 20% de su vida al terminar cada oleada.', 'Reparación: 20% → 40%', 'Reparación: 40% → 60%'] },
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
 * @param {string} key Dot path, such as "pads.damage" or "perks.ice.levels.0".
 * @param {Object} [params] Values for the {placeholders}.
 */
export function translate(key, params = {}) {
  const text = key.split('.').reduce((node, part) => node?.[part], TRANSLATIONS[currentLanguage]);
  if (typeof text !== 'string') return key;
  return text.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match);
}
