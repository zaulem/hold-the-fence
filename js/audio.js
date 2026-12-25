import { STORAGE_KEYS } from './config.js';
import { readStorage, writeStorage } from './storage.js';

/**
 * Short synthesized sounds, so the game ships without audio files.
 * Phone speakers barely play low tones, so even the heavy hits start above 200 Hz.
 * `minGap` is the shortest time between two repeats, for sounds that come in bursts.
 */
const SOUNDS = {
  shoot:    { from: 700, to: 340,  seconds: 0.05, volume: 0.045, wave: 'square' },
  kill:     { from: 520, to: 170,  seconds: 0.14, volume: 0.26,  wave: 'triangle' },
  coin:     { from: 880, to: 1320, seconds: 0.07, volume: 0.09,  wave: 'triangle', minGap: 0.07 },
  pay:      { from: 520, to: 640,  seconds: 0.05, volume: 0.09,  wave: 'triangle', minGap: 0.06 },
  upgrade:  { from: 440, to: 1100, seconds: 0.3,  volume: 0.26,  wave: 'triangle' },
  gateHit:  { from: 340, to: 120,  seconds: 0.16, volume: 0.24,  wave: 'sawtooth' },
  heroHit:  { from: 460, to: 160,  seconds: 0.22, volume: 0.24,  wave: 'sawtooth' },
  boss:     { from: 240, to: 95,   seconds: 0.9,  volume: 0.32,  wave: 'sawtooth' },
  heroFall: { from: 560, to: 140,  seconds: 0.55, volume: 0.2,   wave: 'triangle' },
  gameOver: { from: 440, to: 130,  seconds: 0.7,  volume: 0.24,  wave: 'triangle' },
};
/** Keeps many sounds at once from distorting. */
const LIMITER = { threshold: -10, knee: 6, ratio: 12, attack: 0.002, release: 0.12 };
const SOUND_OFF = 'off';

let audioContext = null;
let output = null;
let isEnabled = readStorage(STORAGE_KEYS.SOUND) !== SOUND_OFF;
/** When each sound with a `minGap` was last played. */
const lastPlayed = new Map();

function createLimiter(context) {
  const limiter = context.createDynamicsCompressor();
  for (const [name, value] of Object.entries(LIMITER)) limiter[name].value = value;
  limiter.connect(context.destination);
  return limiter;
}

/** Browsers only allow sound after a user gesture, so call this from a click. */
export function unlockAudio() {
  try {
    audioContext ??= new AudioContext();
    output ??= createLimiter(audioContext);
    audioContext.resume();
  } catch {
    audioContext = null;
    output = null;
  }
}

export function isSoundEnabled() {
  return isEnabled;
}

/** The choice is remembered for the next visit. */
export function setSoundEnabled(isOn) {
  isEnabled = isOn;
  writeStorage(STORAGE_KEYS.SOUND, isOn ? 'on' : SOUND_OFF);
}

export function playSound(name) {
  if (!isEnabled || audioContext?.state !== 'running') return;
  const { from, to, seconds, volume, wave, minGap = 0 } = SOUNDS[name];
  const now = audioContext.currentTime;
  if (now - (lastPlayed.get(name) ?? -Infinity) < minGap) return;
  lastPlayed.set(name, now);
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  oscillator.connect(gain).connect(output);
  oscillator.start(now);
  oscillator.stop(now + seconds);
}
