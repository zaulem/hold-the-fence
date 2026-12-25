import * as THREE from 'three';

const GRAVITY = 14;
const LIFETIME = 0.6;
const GEOMETRY = new THREE.BoxGeometry(0.15, 0.15, 0.15);
const MATERIALS = {
  bone: new THREE.MeshBasicMaterial({ color: '#f3e8cf' }),
  wood: new THREE.MeshBasicMaterial({ color: '#8a5a38' }),
  gold: new THREE.MeshBasicMaterial({ color: '#ffc83d' }),
  heal: new THREE.MeshBasicMaterial({ color: '#8fe36b' }),
  magic: new THREE.MeshBasicMaterial({ color: '#c04a7a' }),
};

/** Small cubes that burst and fade out. */
export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
  }

  burst(x, y, z, kind, count) {
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(GEOMETRY, MATERIALS[kind]);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const velocity = new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6);
      this.particles.push({ mesh, velocity, timeLeft: LIFETIME });
    }
  }

  update(deltaSeconds) {
    this.particles = this.particles.filter((particle) => {
      const { mesh, velocity } = particle;
      particle.timeLeft -= deltaSeconds;
      if (particle.timeLeft <= 0) {
        this.scene.remove(mesh);
        return false;
      }
      velocity.y -= GRAVITY * deltaSeconds;
      mesh.position.addScaledVector(velocity, deltaSeconds);
      mesh.position.y = Math.max(0.08, mesh.position.y);
      mesh.scale.setScalar(particle.timeLeft / LIFETIME);
      return true;
    });
  }

  clear() {
    this.particles.forEach(({ mesh }) => this.scene.remove(mesh));
    this.particles = [];
  }
}
