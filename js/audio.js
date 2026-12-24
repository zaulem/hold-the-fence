/** Short synthesized sounds, so the game ships without audio files. */
const SOUNDS = {
  shoot:    { from: 620, to: 320,  seconds: 0.05, volume: 0.015, wave: 'square' },
  kill:     { from: 240, to: 90,   seconds: 0.12, volume: 0.05,  wave: 'triangle' },
  coin:     { from: 880, to: 1320, seconds: 0.06, volume: 0.03,  wave: 'square' },
  pay:      { from: 520, to: 640,  seconds: 0.04, volume: 0.025, wave: 'square' },
  upgrade:  { from: 440, to: 1100, seconds: 0.3,  volume: 0.07,  wave: 'triangle' },
  gateHit:  { from: 110, to: 60,   seconds: 0.12, volume: 0.07,  wave: 'sawtooth' },
  heroHit:  { from: 180, to: 70,   seconds: 0.2,  volume: 0.08,  wave: 'sawtooth' },
  boss:     { from: 90,  to: 45,   seconds: 0.9,  volume: 0.12,  wave: 'sawtooth' },
  heroFall: { from: 330, to: 55,   seconds: 0.55, volume: 0.09,  wave: 'triangle' },
  gameOver: { from: 220, to: 60,   seconds: 0.7,  volume: 0.08,  wave: 'triangle' },
};

let audioContext = null;

/** Browsers only allow sound after a user gesture, so call this from a click. */
export function unlockAudio() {
  try {
    audioContext ??= new AudioContext();
    audioContext.resume();
  } catch {
    audioContext = null;
  }
}

export function playSound(name) {
  if (audioContext?.state !== 'running') return;
  const { from, to, seconds, volume, wave } = SOUNDS[name];
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds);
}
