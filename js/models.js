import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MODELS_PATH = 'assets/models/';
const RIGHT_HAND = 'handslotr';
const LEFT_HAND = 'handslotl';

const PROP_NAMES = [
  'crossbow', 'arrow', 'blade', 'axe', 'shield', 'staff',
  'bow', 'great-axe', 'great-sword', 'magic-staff', 'dagger',
  'log-stack', 'stone-chunks', 'anvil', 'torch',
];

/** Share of the original colors lost to the curse. */
const CURSED = 0.45;
const FULLY_CURSED = 1;

/** Which body and weapons each character uses, and how much the curse repaints it. */
const CHARACTERS = {
  hero:    { body: 'hero', [RIGHT_HAND]: 'crossbow' },
  minion:  { body: 'skeleton-minion' },
  rogue:   { body: 'skeleton-rogue', [RIGHT_HAND]: 'blade' },
  warrior: { body: 'skeleton-warrior', [RIGHT_HAND]: 'blade', [LEFT_HAND]: 'shield' },
  mage:    { body: 'skeleton-mage', [RIGHT_HAND]: 'staff' },
  swarm:   { body: 'skeleton-minion' },
  boneKing: { body: 'skeleton-warrior', [RIGHT_HAND]: 'axe' },
  barbarian: { body: 'barbarian', [RIGHT_HAND]: 'great-axe', curse: CURSED },
  ranger: { body: 'ranger', [LEFT_HAND]: 'bow', curse: CURSED },
  cursedMage: { body: 'mage', [RIGHT_HAND]: 'magic-staff', curse: CURSED },
  knight: { body: 'knight', [RIGHT_HAND]: 'great-sword', curse: CURSED },
  // The clone wears the body of the hero, in violet.
  clone: { body: 'hero', [RIGHT_HAND]: 'dagger', curse: FULLY_CURSED },
};

const HIT_FLASH = new THREE.Color('#ffffff');
const ICE_TINT = new THREE.Color('#2f7fd0');
const RAGE_TINT = new THREE.Color('#d3211c');
const NO_TINT = new THREE.Color('#000000');

const models = new Map();
const clips = new Map();
const cursedTextures = new Map();

/** Copy of a texture blended with violet. Copies are shared by characters of the same type. */
function getCursedTexture(texture, share) {
  const key = `${texture.uuid}-${share}`;
  if (!cursedTextures.has(key)) cursedTextures.set(key, paintCursedTexture(texture, share));
  return cursedTextures.get(key);
}

function paintCursedTexture(texture, share) {
  const { width, height } = texture.image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.drawImage(texture.image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    const brightness = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
    const violet = [30 + brightness * 130, 12 + brightness * 70, 58 + brightness * 185];
    for (let channel = 0; channel < 3; channel += 1) {
      data[i + channel] += (violet[channel] - data[i + channel]) * share;
    }
  }
  context.putImageData(pixels, 0, 0);
  const cursedTexture = new THREE.CanvasTexture(canvas);
  cursedTexture.flipY = texture.flipY;
  cursedTexture.colorSpace = texture.colorSpace;
  return cursedTexture;
}

/** Lambert is much cheaper than the default PBR material on phones. */
function toCheapMaterial(material) {
  if (material.name === 'Glow') return new THREE.MeshBasicMaterial({ color: '#ffe45c' });
  return new THREE.MeshLambertMaterial({ map: material.map, side: material.side });
}

/** Each character comes in about 9 skinned parts. One mesh per material saves draw calls. */
function mergeSkinnedParts(root) {
  const partsByMaterial = new Map();
  root.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    const parts = partsByMaterial.get(node.material) ?? [];
    parts.push(node);
    partsByMaterial.set(node.material, parts);
  });
  for (const parts of partsByMaterial.values()) {
    const [first] = parts;
    const canMerge = parts.length > 1 && parts.every((part) => part.skeleton.bones[0] === first.skeleton.bones[0]);
    const geometry = canMerge ? mergeGeometries(parts.map((part) => part.geometry)) : null;
    if (!geometry) continue;
    first.geometry = geometry;
    parts.slice(1).forEach((part) => part.removeFromParent());
  }
}

function prepareModel(root) {
  const cheapMaterials = new Map();
  root.traverse((node) => {
    if (!node.isMesh) return;
    if (!cheapMaterials.has(node.material)) cheapMaterials.set(node.material, toCheapMaterial(node.material));
    node.material = cheapMaterials.get(node.material);
    // Animated characters leave their original bounds, which would hide them by mistake.
    if (node.isSkinnedMesh) node.frustumCulled = false;
  });
  mergeSkinnedParts(root);
  return root;
}

/** @param {(percent: number) => void} onProgress */
export async function loadModels(onProgress) {
  const loader = new GLTFLoader().setPath(MODELS_PATH);
  const bodyNames = [...new Set(Object.values(CHARACTERS).map(({ body }) => body))];
  const names = [...bodyNames, ...PROP_NAMES, 'animations'];
  let loadedCount = 0;

  await Promise.all(names.map(async (name) => {
    const gltf = await loader.loadAsync(`${name}.glb`);
    if (name === 'animations') gltf.animations.forEach((clip) => clips.set(clip.name, clip));
    else models.set(name, prepareModel(gltf.scene));
    loadedCount += 1;
    onProgress(Math.round((loadedCount / names.length) * 100));
  }));
}

export function createProp(name) {
  return models.get(name).clone();
}

export function getClip(name) {
  return clips.get(name);
}

/** Keeps only the tracks of the bones accepted by the filter. */
export function filterClip(name, acceptsBone) {
  const clip = clips.get(name);
  const tracks = clip.tracks.filter((track) => acceptsBone(track.name.split('.')[0]));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/** One animated character with its own skeleton and materials. */
export class Character {
  constructor(type, scale) {
    const { body, curse = 0, ...weapons } = CHARACTERS[type];
    this.root = cloneSkinned(models.get(body));
    this.root.scale.setScalar(scale);
    this.mixer = new THREE.AnimationMixer(this.root);
    this.actions = new Map();
    this.currentAction = null;
    this.tintedMaterials = [];

    for (const [bone, weapon] of Object.entries(weapons)) {
      this.root.getObjectByName(bone).add(createProp(weapon));
    }
    this.makeMaterialsUnique();
    if (curse > 0) this.applyCurse(curse);
  }

  applyCurse(share) {
    for (const material of this.tintedMaterials) material.map = getCursedTexture(material.map, share);
  }

  /** Tints must not spread to other characters that share the same model. */
  makeMaterialsUnique() {
    const copies = new Map();
    this.root.traverse((node) => {
      if (!node.isMesh || !node.material.isMeshLambertMaterial) return;
      if (!copies.has(node.material)) copies.set(node.material, node.material.clone());
      node.material = copies.get(node.material);
    });
    this.tintedMaterials = [...copies.values()];
  }

  setTint({ isHit = false, isSlowed = false, isEnraged = false } = {}) {
    let tint = NO_TINT;
    if (isHit) tint = HIT_FLASH;
    else if (isSlowed) tint = ICE_TINT;
    else if (isEnraged) tint = RAGE_TINT;
    const intensity = isHit ? 0.8 : 0.45;
    for (const material of this.tintedMaterials) {
      material.emissive.copy(tint);
      material.emissiveIntensity = intensity;
    }
  }

  /**
   * Cross-fades to an animation.
   * @param {string} name
   * @param {{ seconds?: number, speed?: number, loop?: boolean, fade?: number }} [options]
   *   `seconds` stretches the clip to last exactly that long.
   */
  play(name, { seconds, speed = 1, loop = true, fade = 0.12 } = {}) {
    if (!this.actions.has(name)) this.actions.set(name, this.mixer.clipAction(getClip(name)));
    const action = this.actions.get(name);
    action.timeScale = seconds ? action.getClip().duration / seconds : speed;
    if (loop && action === this.currentAction) return;
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce);
    action.clampWhenFinished = !loop;
    if (this.currentAction && this.currentAction !== action) this.currentAction.fadeOut(fade);
    action.fadeIn(this.currentAction ? fade : 0).play();
    this.currentAction = action;
  }

  stopAll() {
    this.mixer.stopAllAction();
    this.currentAction = null;
  }

  update(deltaSeconds) {
    this.mixer.update(deltaSeconds);
  }
}
