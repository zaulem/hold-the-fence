import * as THREE from 'three';
import { ENEMY_PATH } from './config.js';
import { createProp } from './models.js';

const COLORS = {
  background: '#a39a63', ground: '#b3a562', path: '#e2cf9c', stone: '#717c8c', stoneDark: '#596373',
  wood: '#8a5a38', woodDark: '#6b4229', woodTip: '#b98352', leafOrange: '#c9642f', leafGreen: '#5d7a3c', leafGold: '#d99a34',
};
const CAMERA_FOV = 40;
const CAMERA_FOCUS_Z = -3.2;
const CAMERA_FOLLOW_SHARE = 0.3;
const MIN_CAMERA_DISTANCE = 31;
const MAX_CAMERA_DISTANCE = 48;
/** The camera sits this high and this far back, as shares of its distance. */
const CAMERA_HEIGHT = 0.8;
const CAMERA_BACK = 0.6;
/** With the hero just outside the gate, the ground must be visible down to here: the end of the shop tiles. */
const SHOP_BOTTOM_Z = 8.1;
const GATE_VIEW_HERO_Z = -1.5;
const VISIBLE_HALF_WIDTH = 5.7;
const BASE_WIDTH = 10.4;
const BASE_DEPTH = 9.2;
const TREE_COUNT = 90;
const TREE_SEED = 7;

const lambert = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });

/** Small seeded generator, so the forest looks the same on every visit. */
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Owns the renderer, the camera and all the scenery that does not move. */
export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    // Only scenery casts real shadows, so they are drawn once and reused.
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.background);
    this.scene.fog = new THREE.Fog(COLORS.background, 42, 80);
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 1, 150);
    this.cameraDistance = MIN_CAMERA_DISTANCE;
    this.cameraFocusZ = CAMERA_FOCUS_Z;
    this.cameraZ = CAMERA_FOCUS_Z;
    this.materials = Object.fromEntries(Object.entries(COLORS).map(([name, color]) => [name, lambert(color)]));

    this.addLights();
    this.addGround();
    this.addFence();
    this.addForest();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  refreshShadows() {
    this.renderer.shadowMap.needsUpdate = true;
  }

  addMesh(parent, geometry, material, x, y, z, castShadow = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  addLights() {
    const sun = new THREE.DirectionalLight('#ffdfae', 2.6);
    sun.position.set(-9, 18, 5);
    sun.target.position.set(0, 0, -4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.001;
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 18, bottom: -18 });
    this.scene.add(new THREE.HemisphereLight('#fff3dc', '#7d6f8f', 2), sun, sun.target);
  }

  addGround() {
    const { ground, path, stone, stoneDark } = this.materials;
    const field = this.addMesh(this.scene, new THREE.PlaneGeometry(160, 160), ground, 0, 0, 0, false);
    field.rotation.x = -Math.PI / 2;

    this.addMesh(this.scene, new THREE.BoxGeometry(BASE_WIDTH, 0.1, BASE_DEPTH), stone, 0, 0, BASE_DEPTH / 2 + 0.1, false);
    const slab = new THREE.BoxGeometry(1.1, 0.04, 0.7);
    const random = createRandom(TREE_SEED + 4);
    for (let i = 0; i < 26; i += 1) {
      this.addMesh(this.scene, slab, stoneDark, (random() - 0.5) * 9, 0.045, 0.7 + random() * 8, false);
    }

    const corner = new THREE.CylinderGeometry(0.95, 0.95, 0.06, 20);
    ENEMY_PATH.forEach(([x, z], index) => {
      this.addMesh(this.scene, corner, path, x, 0.01, z, false);
      const next = ENEMY_PATH[index + 1];
      if (!next) return;
      const [nextX, nextZ] = next;
      const segment = new THREE.BoxGeometry(1.9, 0.06, Math.hypot(nextX - x, nextZ - z));
      const mesh = this.addMesh(this.scene, segment, path, (x + nextX) / 2, 0.01, (z + nextZ) / 2, false);
      mesh.rotation.y = Math.atan2(nextX - x, nextZ - z);
    });
    this.addGraveyard();
  }

  /** Tombstones around the place where the skeletons rise. */
  addGraveyard() {
    const { stone, stoneDark } = this.materials;
    const slab = new THREE.BoxGeometry(0.7, 1, 0.22);
    const top = new THREE.CylinderGeometry(0.35, 0.35, 0.22, 12);
    const spots = [[-4.7, -15.8], [-4.9, -13.9], [-1.3, -16], [-1.1, -14.2], [-3.9, -17.4], [-2.1, -17.5]];
    spots.forEach(([x, z], index) => {
      const grave = new THREE.Group();
      this.addMesh(grave, slab, index % 2 ? stone : stoneDark, 0, 0.45, 0);
      this.addMesh(grave, top, index % 2 ? stone : stoneDark, 0, 0.95, 0).rotation.x = Math.PI / 2;
      grave.position.set(x, 0, z);
      grave.rotation.set(0, (index - 2) * 0.12, index % 2 ? 0.08 : -0.06);
      this.scene.add(grave);
    });
  }

  addFence() {
    const { wood, woodDark, woodTip } = this.materials;
    const postGeometry = new THREE.BoxGeometry(0.42, 1.3, 0.32);
    const tipGeometry = new THREE.ConeGeometry(0.3, 0.42, 4);
    const random = createRandom(TREE_SEED);
    const addPost = (x, z) => {
      const height = 0.9 + random() * 0.25;
      this.addMesh(this.scene, postGeometry, random() < 0.5 ? wood : woodDark, x, 0.65 * height, z).scale.y = height;
      this.addMesh(this.scene, tipGeometry, woodTip, x, 1.3 * height + 0.2, z).rotation.y = Math.PI / 4;
    };
    for (let x = 1.6; x <= 5.2; x += 0.45) {
      addPost(x, 0);
      addPost(-x, 0);
    }
    for (let z = 0.45; z <= BASE_DEPTH; z += 0.45) {
      addPost(5.2, z);
      addPost(-5.2, z);
    }

    this.gate = new THREE.Group();
    for (const side of [-1, 1]) {
      this.addMesh(this.gate, new THREE.BoxGeometry(3, 0.2, 0.2), woodDark, 0, 0.55, 0).rotation.z = side * 0.22;
    }
    for (let x = -1; x <= 1; x += 0.5) {
      this.addMesh(this.gate, new THREE.BoxGeometry(0.22, 1.05, 0.2), wood, x, 0.52, 0.05);
    }
    this.scene.add(this.gate);
  }

  addForest() {
    const { woodDark, leafOrange, leafGreen, leafGold, stoneDark } = this.materials;
    const random = createRandom(TREE_SEED);
    const trunk = new THREE.CylinderGeometry(0.16, 0.24, 1, 6);
    const crown = new THREE.IcosahedronGeometry(0.95, 0);
    const rock = new THREE.DodecahedronGeometry(0.6);
    const leaves = [leafOrange, leafGreen, leafGold];
    for (let i = 0; i < TREE_COUNT; i += 1) {
      const x = (random() - 0.5) * 58;
      const z = random() * 46 - 33;
      const isPlayArea = Math.abs(x) < 6.4 && z > -19;
      if (isPlayArea) continue;
      const scale = 0.8 + random() * 0.9;
      if (random() < 0.25) {
        this.addMesh(this.scene, rock, stoneDark, x, 0.2, z).scale.setScalar(scale);
        continue;
      }
      const tree = new THREE.Group();
      const leaf = leaves[Math.floor(random() * leaves.length)];
      this.addMesh(tree, trunk, woodDark, 0, 0.5, 0);
      this.addMesh(tree, crown, leaf, 0, 1.6, 0);
      this.addMesh(tree, crown, leaf, 0.25, 2.5, 0.1).scale.setScalar(0.65);
      tree.position.set(x, 0, z);
      tree.rotation.y = random() * Math.PI * 2;
      tree.scale.setScalar(scale);
      this.scene.add(tree);
    }
  }

  /** Decoration that depends on downloaded models, added once they are ready. */
  addProps() {
    const decorations = [
      ['anvil', -4.4, 4.95, 0.65, 0.5], ['log-stack', 4.3, 5.05, 0.6, 1.4], ['stone-chunks', 7, 1.5, 1.1, 0.4],
      ['log-stack', -7.2, 3.5, 1.2, 0.3], ['torch', -1.62, 0.36, 1.1, 0], ['torch', 1.62, 0.36, 1.1, 0],
    ];
    for (const [name, x, z, scale, rotation] of decorations) {
      const prop = createProp(name);
      prop.position.set(x, name === 'torch' ? 1.05 : 0.05, z);
      prop.scale.setScalar(scale);
      prop.rotation.y = rotation;
      prop.traverse((node) => { node.castShadow = true; });
      this.scene.add(prop);
    }
    this.refreshShadows();
  }

  resize() {
    const { innerWidth: width, innerHeight: height } = window;
    if (!width || !height) return;
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // Narrow phones need more distance so the full base width stays visible.
    const halfWidthPerUnit = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)) * this.camera.aspect;
    this.cameraDistance = THREE.MathUtils.clamp(
      VISIBLE_HALF_WIDTH / halfWidthPerUnit, MIN_CAMERA_DISTANCE, MAX_CAMERA_DISTANCE,
    );
    this.cameraFocusZ = CAMERA_FOCUS_Z + this.getShopShift();
    this.refreshShadows();
  }

  /** How far the view must move down so short screens do not cut the prices of the tiles. */
  getShopShift() {
    const lowestRay = Math.atan2(CAMERA_HEIGHT, CAMERA_BACK) + THREE.MathUtils.degToRad(CAMERA_FOV / 2);
    const visibleDepth = this.cameraDistance * (CAMERA_BACK - CAMERA_HEIGHT / Math.tan(lowestRay));
    const focusAtGate = CAMERA_FOCUS_Z + (GATE_VIEW_HERO_Z - 1) * CAMERA_FOLLOW_SHARE;
    return Math.max(0, SHOP_BOTTOM_Z - (focusAtGate + visibleDepth));
  }

  render(deltaSeconds, focusZ) {
    const targetZ = this.cameraFocusZ + (focusZ - 1) * CAMERA_FOLLOW_SHARE;
    this.cameraZ += (targetZ - this.cameraZ) * Math.min(1, deltaSeconds * 4);
    this.camera.position.set(0, this.cameraDistance * CAMERA_HEIGHT, this.cameraZ + this.cameraDistance * CAMERA_BACK);
    this.camera.lookAt(0, 0, this.cameraZ);
    this.renderer.render(this.scene, this.camera);
  }
}
