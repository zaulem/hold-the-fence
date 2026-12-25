import { ENEMY_TYPES, STORAGE_KEYS } from './config.js';
import { translate } from './i18n.js';
import { readStorage, writeStorage } from './storage.js';

const TUTORIAL_STEPS = ['move', 'coins', 'shop'];
const MOVE_SECONDS_TO_LEARN = 0.8;
/** Waits for the wave banner to leave before explaining a new enemy. */
const INTRO_DELAY = 1.8;
const INTRO_SECONDS = 5.5;
const TYPES_WITHOUT_INTRO = new Set(['minion']);

/** Explains the game while it is being played: first-run tips and new enemies. */
export class Guide {
  constructor(ui) {
    this.ui = ui;
    this.reset();
  }

  reset() {
    const isTutorialDone = readStorage(STORAGE_KEYS.TUTORIAL_DONE) === 'true';
    this.step = isTutorialDone ? TUTORIAL_STEPS.length : 0;
    this.moveTime = 0;
    this.knownTypes = new Set(TYPES_WITHOUT_INTRO);
    this.pendingIntros = [];
    this.intro = null;
    this.refresh();
  }

  get currentStep() {
    return TUTORIAL_STEPS[this.step];
  }

  update(deltaSeconds, isMoving) {
    if (this.currentStep === 'move' && isMoving) {
      this.moveTime += deltaSeconds;
      if (this.moveTime > MOVE_SECONDS_TO_LEARN) this.completeStep('move');
    }
    this.updateIntro(deltaSeconds);
  }

  updateIntro(deltaSeconds) {
    if (!this.intro && this.pendingIntros.length > 0) {
      this.intro = { type: this.pendingIntros.shift(), delay: INTRO_DELAY, timeLeft: INTRO_SECONDS };
    }
    if (!this.intro) return;
    if (this.intro.delay > 0) {
      this.intro.delay -= deltaSeconds;
      if (this.intro.delay <= 0) this.refresh();
      return;
    }
    this.intro.timeLeft -= deltaSeconds;
    if (this.intro.timeLeft > 0) return;
    this.intro = null;
    this.refresh();
  }

  completeStep(step) {
    if (this.currentStep !== step) return;
    this.step += 1;
    if (this.step === TUTORIAL_STEPS.length) writeStorage(STORAGE_KEYS.TUTORIAL_DONE, 'true');
    this.refresh();
  }

  onCoinCollected() {
    this.completeStep('coins');
  }

  onPurchase() {
    this.completeStep('shop');
  }

  onEnemySpawned(type) {
    if (this.knownTypes.has(type)) return;
    this.knownTypes.add(type);
    this.pendingIntros.push(type);
  }

  /** Draws the notice that matters now, or hides it. */
  refresh() {
    if (this.intro && this.intro.delay <= 0) {
      const { type } = this.intro;
      const label = translate(ENEMY_TYPES[type]?.isBoss ? 'newBoss' : 'newEnemy');
      this.ui.showNotice(`${label}: ${translate(`enemies.${type}.name`)}`, translate(`enemies.${type}.rule`));
    } else if (this.currentStep === 'move') {
      this.ui.showMoveHint();
    } else if (this.currentStep) {
      this.ui.showNotice('', translate(`tutorial.${this.currentStep}`));
    } else {
      this.ui.hideNotice();
    }
  }
}
