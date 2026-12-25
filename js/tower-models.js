import * as THREE from 'three';
import { createProp } from './models.js';

const SHOT_SECONDS = 0.35;
const PLATFORM_HEIGHT = 1.95;
const BASIC_WEAPON_HEIGHT = 2.45;
const RECOIL_DISTANCE = 0.55;

const STAFF_SCALE = 1.85;
const STAFF_HEIGHT = 2.3;
const TIP_HEIGHT = 4.1;
const TIP_X = 0.07;

const MAGIC_COLOR = '#7be0a0';
const GLOW_MATERIAL = new THREE.MeshBasicMaterial({ color: MAGIC_COLOR });
const HALO_MATERIAL = new THREE.MeshBasicMaterial({ color: MAGIC_COLOR, transparent: true, opacity: 0.3, depthWrite: false });
const CRYSTAL_GEOMETRY = new THREE.OctahedronGeometry(0.2).scale(1, 1.7, 1);
const CRYSTAL_COUNT = 3;
const CRYSTAL_ORBIT = 0.85;
const CRYSTAL_HEIGHT = 1.95;
const CRYSTAL_SPEED = 1.3;

const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);

/** Wooden platform with the crossbow of a tower that has no specialization yet. */
function createBasicModel(stage) {
  const { wood, woodDark, stone } = stage.materials;
  const root = new THREE.Group();
  for (const sideX of [-0.5, 0.5]) {
    for (const sideZ of [-0.42, 0.42]) {
      stage.addMesh(root, box(0.18, PLATFORM_HEIGHT, 0.18), woodDark, sideX, PLATFORM_HEIGHT / 2, sideZ);
    }
  }
  stage.addMesh(root, box(1.3, 0.5, 1.15), stone, 0, 0.25, 0);
  stage.addMesh(root, box(1.5, 0.18, 1.35), wood, 0, PLATFORM_HEIGHT, 0);
  for (const [railX, railZ, width, depth] of [[0, -0.62, 1.5, 0.1], [0, 0.62, 1.5, 0.1], [-0.7, 0, 0.1, 1.3], [0.7, 0, 0.1, 1.3]]) {
    stage.addMesh(root, box(width, 0.28, depth), woodDark, railX, PLATFORM_HEIGHT + 0.22, railZ);
  }
  const weapon = createProp('crossbow');
  weapon.position.y = BASIC_WEAPON_HEIGHT;
  weapon.rotation.y = Math.PI;
  root.add(weapon);
  return {
    root,
    muzzleHeight: BASIC_WEAPON_HEIGHT,
    aim: (angle) => { weapon.rotation.y = angle; },
    animate: () => {},
  };
}

/** Big ballista on a cart. The ballista turns and kicks back; the cart stays still. */
function createHeavyModel(stage) {
  const { wood, woodDark, woodTip, stoneDark } = stage.materials;
  const root = new THREE.Group();
  stage.addMesh(root, box(1.35, 0.22, 1.6), wood, 0, 0.78, 0);
  for (const side of [-1, 1]) {
    stage.addMesh(root, box(0.12, 0.3, 1.6), woodDark, side * 0.68, 0.98, 0);
    for (const wheelZ of [-0.48, 0.48]) {
      const tire = stage.addMesh(root, new THREE.CylinderGeometry(0.44, 0.44, 0.18, 14), woodDark, side * 0.86, 0.44, wheelZ);
      const face = stage.addMesh(root, new THREE.CylinderGeometry(0.32, 0.32, 0.2, 14), woodTip, side * 0.86, 0.44, wheelZ);
      const hub = stage.addMesh(root, new THREE.CylinderGeometry(0.13, 0.13, 0.28, 8), stoneDark, side * 0.86, 0.44, wheelZ);
      for (const part of [tire, face, hub]) part.rotation.z = Math.PI / 2;
    }
  }
  stage.addMesh(root, new THREE.CylinderGeometry(0.26, 0.42, 0.62, 8), stoneDark, 0, 1.2, 0);

  const turret = new THREE.Group();
  turret.position.y = 1.62;
  turret.rotation.y = Math.PI;
  const slide = new THREE.Group();
  stage.addMesh(slide, box(0.3, 0.2, 1.7), woodDark, 0, -0.08, 0, false);
  const weapon = createProp('crossbow');
  weapon.scale.setScalar(2);
  weapon.position.y = 0.12;
  slide.add(weapon);
  turret.add(slide);
  root.add(turret);
  return {
    root,
    muzzleHeight: 1.8,
    aim: (angle) => { turret.rotation.y = angle; },
    animate: (time, shotStrength) => { slide.position.z = -RECOIL_DISTANCE * shotStrength; },
  };
}

/** Giant staff stuck in a stone base, with crystals around it and a tip that flares with every shot. */
function createArcaneModel(stage) {
  const { stone, stoneDark } = stage.materials;
  const root = new THREE.Group();
  stage.addMesh(root, new THREE.CylinderGeometry(0.78, 0.92, 0.4, 8), stoneDark, 0, 0.2, 0);
  stage.addMesh(root, new THREE.CylinderGeometry(0.6, 0.75, 0.4, 8), stone, 0, 0.6, 0);
  stage.addMesh(root, new THREE.CylinderGeometry(0.3, 0.45, 0.3, 8), stoneDark, 0, 0.92, 0);

  const staff = createProp('magic-staff');
  staff.scale.setScalar(STAFF_SCALE);
  staff.position.y = STAFF_HEIGHT;
  root.add(staff);

  const tip = new THREE.Group();
  tip.position.set(TIP_X, TIP_HEIGHT, 0);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), GLOW_MATERIAL);
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52, 2), HALO_MATERIAL);
  tip.add(core, halo);
  root.add(tip);

  const orbit = new THREE.Group();
  const crystals = Array.from({ length: CRYSTAL_COUNT }, (_, index) => {
    const crystal = new THREE.Mesh(CRYSTAL_GEOMETRY, GLOW_MATERIAL);
    const angle = (index / CRYSTAL_COUNT) * Math.PI * 2;
    crystal.position.set(Math.cos(angle) * CRYSTAL_ORBIT, CRYSTAL_HEIGHT, Math.sin(angle) * CRYSTAL_ORBIT);
    orbit.add(crystal);
    return crystal;
  });
  root.add(orbit);
  return {
    root,
    muzzleHeight: TIP_HEIGHT,
    aim: () => {},
    animate: (time, shotStrength) => {
      orbit.rotation.y = time * CRYSTAL_SPEED;
      crystals.forEach((crystal, index) => { crystal.position.y = CRYSTAL_HEIGHT + Math.sin(time * 2 + index * 2) * 0.14; });
      tip.scale.setScalar(1 + Math.sin(time * 3) * 0.08 + shotStrength * 0.6);
    },
  };
}

const MODEL_FACTORIES = { basic: createBasicModel, heavy: createHeavyModel, arcane: createArcaneModel };

/** The three looks of one tower. Only one of them is visible at a time. */
export class TowerModel {
  constructor(stage, x, z) {
    this.models = Object.fromEntries(Object.entries(MODEL_FACTORIES).map(([kind, create]) => [kind, create(stage)]));
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    this.group.visible = false;
    for (const { root } of Object.values(this.models)) this.group.add(root);
    stage.scene.add(this.group);
    this.time = 0;
    this.shotTime = 0;
    this.show('basic', 1);
  }

  show(kind, scale) {
    this.current = this.models[kind];
    this.group.scale.setScalar(scale);
    for (const model of Object.values(this.models)) model.root.visible = model === this.current;
  }

  /** Height from which the projectiles leave. */
  get muzzleHeight() {
    return this.current.muzzleHeight * this.group.scale.y;
  }

  aim(angle) {
    this.current.aim(angle);
  }

  playShot() {
    this.shotTime = SHOT_SECONDS;
  }

  update(deltaSeconds) {
    this.time += deltaSeconds;
    this.shotTime = Math.max(0, this.shotTime - deltaSeconds);
    this.current.animate(this.time, (this.shotTime / SHOT_SECONDS) ** 2);
  }
}
