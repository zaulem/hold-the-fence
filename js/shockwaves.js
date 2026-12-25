import * as THREE from 'three';

const GROW_SECONDS = 0.22;
const FADE_SECONDS = 0.28;
const GROUND_HEIGHT = 0.14;
const COLOR = '#7be0a0';
const RING_OPACITY = 0.95;
const DISC_OPACITY = 0.35;
/** Both shapes have a radius of 1, so their scale is the radius of the explosion. */
const RING_GEOMETRY = new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2);
const DISC_GEOMETRY = new THREE.CircleGeometry(0.88, 40).rotateX(-Math.PI / 2);

/** Waves on the ground that grow until they cover the exact area hurt by an explosion. */
export class ShockwaveManager {
  constructor(scene) {
    this.scene = scene;
    this.waves = [];
    this.pool = [];
  }

  start(x, z, radius) {
    const wave = this.pool.pop() ?? this.createWave();
    wave.group.position.set(x, GROUND_HEIGHT, z);
    wave.group.visible = true;
    wave.radius = radius;
    wave.age = 0;
    this.draw(wave);
    this.waves.push(wave);
  }

  createWave() {
    const [ring, disc] = [RING_GEOMETRY, DISC_GEOMETRY].map((geometry) => (
      new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, depthWrite: false }))
    ));
    const group = new THREE.Group();
    group.add(ring, disc);
    this.scene.add(group);
    return { group, ring, disc, radius: 0, age: 0 };
  }

  draw({ group, ring, disc, radius, age }) {
    const growth = Math.min(1, age / GROW_SECONDS);
    // Fast at first and slower at the end, like a real blast.
    group.scale.setScalar(Math.max(0.01, radius * (1 - (1 - growth) ** 2)));
    const strength = 1 - Math.max(0, age - GROW_SECONDS) / FADE_SECONDS;
    ring.material.opacity = RING_OPACITY * strength;
    disc.material.opacity = DISC_OPACITY * strength;
  }

  update(deltaSeconds) {
    this.waves = this.waves.filter((wave) => {
      wave.age += deltaSeconds;
      if (wave.age < GROW_SECONDS + FADE_SECONDS) {
        this.draw(wave);
        return true;
      }
      this.release(wave);
      return false;
    });
  }

  release(wave) {
    wave.group.visible = false;
    this.pool.push(wave);
  }

  clear() {
    this.waves.forEach((wave) => this.release(wave));
    this.waves = [];
  }
}
