import * as THREE from 'three';

const GROUND_HEIGHT = 0.12;
const RING_WIDTH = 0.16;
const RING_COLOR = '#8fd0ff';

/** Circles on the ground that show how far the towers reach, while the hero stands on a related tile. */
export class RangeIndicator {
  constructor(game) {
    this.game = game;
    this.towerRings = new Map(game.towers.towers.map((tower) => [tower, this.createRing()]));
  }

  createRing() {
    const material = new THREE.MeshBasicMaterial({ color: RING_COLOR, transparent: true, opacity: 0.75, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    this.game.stage.scene.add(mesh);
    return { mesh, radius: 0 };
  }

  update() {
    const { shop, towers } = this.game;
    const activeId = shop.activePad?.id;
    for (const [tower, ring] of this.towerRings) {
      const isRelevant = activeId === 'range' || activeId === tower.id;
      this.draw(ring, tower, towers.range, tower.level > 0 && isRelevant);
    }
  }

  draw(ring, { x, z }, radius, isVisible) {
    ring.mesh.visible = isVisible;
    if (!isVisible) return;
    ring.mesh.position.set(x, GROUND_HEIGHT, z);
    if (ring.radius === radius) return;
    ring.radius = radius;
    ring.mesh.geometry.dispose();
    ring.mesh.geometry = new THREE.RingGeometry(radius - RING_WIDTH, radius, 72);
  }

  hide() {
    this.towerRings.forEach(({ mesh }) => { mesh.visible = false; });
  }
}
