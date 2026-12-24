const JOYSTICK_RADIUS = 40;
const DEAD_ZONE = 5;
const KEY_DIRECTIONS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/** Turns keyboard and touch input into one movement direction { x, z }. */
export class InputController {
  constructor(canvas, joystick, knob) {
    this.joystick = joystick;
    this.knob = knob;
    this.direction = { x: 0, z: 0 };
    this.pressedKeys = new Set();
    this.pointer = null;
    this.enabled = false;

    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.onKeyUp(event));
    window.addEventListener('blur', () => this.reset());
    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event, canvas));
    canvas.addEventListener('pointermove', (event) => this.onPointerMove(event));
    canvas.addEventListener('pointerup', (event) => this.onPointerUp(event));
    canvas.addEventListener('pointercancel', (event) => this.onPointerUp(event));
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.reset();
  }

  reset() {
    this.pointer = null;
    this.pressedKeys.clear();
    this.joystick.hidden = true;
    this.setDirection(0, 0);
  }

  setDirection(x, z) {
    this.direction.x = x;
    this.direction.z = z;
  }

  onKeyDown(event) {
    if (!this.enabled || !(event.code in KEY_DIRECTIONS)) return;
    event.preventDefault();
    this.pressedKeys.add(event.code);
    this.updateFromKeys();
  }

  onKeyUp(event) {
    if (this.pressedKeys.delete(event.code)) this.updateFromKeys();
  }

  updateFromKeys() {
    let x = 0;
    let z = 0;
    for (const code of this.pressedKeys) {
      x += KEY_DIRECTIONS[code][0];
      z += KEY_DIRECTIONS[code][1];
    }
    const length = Math.hypot(x, z) || 1;
    this.setDirection(x / length, z / length);
  }

  onPointerDown(event, canvas) {
    if (!this.enabled || this.pointer) return;
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    this.joystick.style.left = `${event.clientX}px`;
    this.joystick.style.top = `${event.clientY}px`;
    this.knob.style.transform = '';
    this.joystick.hidden = false;
  }

  onPointerMove(event) {
    if (event.pointerId !== this.pointer?.id) return;
    const offsetX = event.clientX - this.pointer.x;
    const offsetY = event.clientY - this.pointer.y;
    const distance = Math.hypot(offsetX, offsetY);
    const strength = distance < DEAD_ZONE ? 0 : Math.min(1, distance / JOYSTICK_RADIUS) / distance;
    this.setDirection(offsetX * strength, offsetY * strength);
    const knobX = this.direction.x * JOYSTICK_RADIUS;
    const knobY = this.direction.z * JOYSTICK_RADIUS;
    this.knob.style.transform = `translate(${knobX}px, ${knobY}px)`;
  }

  onPointerUp(event) {
    if (event.pointerId === this.pointer?.id) this.reset();
  }
}
