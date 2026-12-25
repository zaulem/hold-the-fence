import * as THREE from 'three';

const NEAR_TOWER_DISTANCE = 3;
const GROUND_HEIGHT = 0.12;
const RING_WIDTH = 0.16;

/** Circles on the ground that show how far the hero and the towers reach. */
export class RangeIndicator {
  constructor(game) {
    this.game = game;
    this.heroRing = this.createRing('#8fe36b');
    this.towerRings = new Map(game.towers.towers.map((tower) => [tower, this.createRing('#8fd0ff')]));
  }

  createRing(color) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    this.game.stage.scene.add(mesh);
    return { mesh, radius: 0 };
  }

  update() {
    const { hero, shop, towers } = this.game;
    const isOnRangePad = shop.activePad?.id === 'range';
    this.draw(this.heroRing, hero, hero.range, isOnRangePad);
    for (const [tower, ring] of this.towerRings) {
      const isNear = Math.hypot(hero.x - tower.x, hero.z - tower.z) < NEAR_TOWER_DISTANCE;
      const isRelevant = isOnRangePad || (hero.z > 0 && isNear);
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
    this.heroRing.mesh.visible = false;
    this.towerRings.forEach(({ mesh }) => { mesh.visible = false; });
  }
}
