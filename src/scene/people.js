// Customers at the counter and the crowd strolling in the lane.
import * as THREE from 'three';
import { ball, box, tube, paint, merge, solid } from './geo.js';
import { NIGHT } from '../config.js';

const LOOKS = [
  { skin: '#c98c5e', top: '#ff5a4d', legs: '#2f3f78', head: 'hair', hair: '#1d1418' },
  { skin: '#e0ab7d', top: '#2fb5a8', legs: '#1f8f86', head: 'tudung', hair: '#ffd9e6' },
  { skin: '#8a5636', top: '#ffd23b', legs: '#4a4a5e', head: 'hair', hair: '#0f0b0e' },
  { skin: '#d69a6b', top: '#3f7fe0', legs: '#2d5cae', head: 'songkok', hair: '#17121c' },
  { skin: '#eab98e', top: '#f4f1e2', legs: '#c2452f', head: 'bun', hair: '#2a1a16' },
  { skin: '#b97a4e', top: '#a457d6', legs: '#7d3bb0', head: 'tudung', hair: '#6fe0c4' },
  { skin: '#a56a42', top: '#36b35f', legs: '#5d5048', head: 'cap', hair: '#e8332c' },
];

function personGeometry(look) {
  const p = [];
  const long = look.head === 'tudung' || look.head === 'songkok';
  if (long) {
    p.push(tube(0.23, 0.3, 0.72, look.legs, 0, 0.42, 0));
  } else {
    p.push(tube(0.1, 0.09, 0.72, look.legs, -0.12, 0.42, 0), tube(0.1, 0.09, 0.72, look.legs, 0.12, 0.42, 0));
  }
  p.push(box(0.15, 0.09, 0.26, '#241a22', -0.12, 0.05, 0.04), box(0.15, 0.09, 0.26, '#241a22', 0.12, 0.05, 0.04));
  p.push(tube(0.22, 0.27, 0.62, look.top, 0, 1.04, 0));
  p.push(ball(0.22, look.top, 0, 1.33, 0));
  for (const s of [-1, 1]) {
    p.push(tube(0.075, 0.07, 0.5, look.top, s * 0.29, 1.12, 0.04, -0.2, 0, s * 0.22));
    p.push(ball(0.075, look.skin, s * 0.35, 0.85, 0.09));
  }
  p.push(ball(0.23, look.skin, 0, 1.68, 0));
  // Face, on the +z side.
  p.push(ball(0.032, '#1b1216', -0.08, 1.71, 0.205), ball(0.032, '#1b1216', 0.08, 1.71, 0.205));
  p.push(paint(new THREE.TorusGeometry(0.055, 0.012, 5, 8, Math.PI), '#7d2f2c', 0, 1.625, 0.212, 0.2, 0, Math.PI));
  p.push(ball(0.028, look.skin, 0, 1.665, 0.228));

  if (look.head === 'tudung') {
    p.push(ball(0.268, look.hair, 0, 1.72, -0.055));
    p.push(tube(0.17, 0.33, 0.34, look.hair, 0, 1.4, 0));
  } else {
    p.push(ball(0.245, look.hair, 0, 1.74, -0.055));
    if (look.head === 'songkok') p.push(tube(0.2, 0.225, 0.19, '#17121c', 0, 1.92, -0.02));
    if (look.head === 'bun') p.push(ball(0.11, look.hair, 0, 1.99, -0.1));
    if (look.head === 'cap') p.push(tube(0.2, 0.245, 0.13, look.hair, 0, 1.87, -0.01), box(0.3, 0.03, 0.2, look.hair, 0, 1.83, 0.25));
  }
  return merge(p);
}

export const SLOT_X = [-1.12, 0, 1.12];
export const COUNTER_Z = 0.35;

export class People {
  constructor(scene) {
    this.geometries = LOOKS.map(personGeometry);
    const blob = new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2);
    const shade = new THREE.MeshBasicMaterial({ color: '#0c0618', transparent: true, opacity: 0.45, depthWrite: false });

    this.customers = Array.from({ length: NIGHT.slots }, () => {
      const mesh = new THREE.Mesh(this.geometries[0], solid);
      const shadow = new THREE.Mesh(blob, shade);
      shadow.position.y = 0.02;
      const group = new THREE.Group();
      group.add(mesh, shadow);
      group.visible = false;
      scene.add(group);
      return { group, mesh, id: null };
    });

    // Crowd: a few instanced sets, one draw call each.
    this.crowd = [];
    const sets = [0, 1, 3, 4, 5];
    this.sets = sets.map((look) => {
      const mesh = new THREE.InstancedMesh(this.geometries[look], solid, 4);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    });
    for (let i = 0; i < sets.length * 4; i++) {
      this.crowd.push({
        set: i % sets.length, index: Math.floor(i / sets.length),
        x: (i % 2 ? 1 : -1) * (0.35 + ((i * 7) % 10) / 10 * 1.05),
        z: -3.5 - ((i * 61.8) % 100) / 100 * 22,
        speed: (i % 2 ? 1 : -1) * (0.45 + ((i * 13) % 10) / 25),
        scale: 0.9 + ((i * 3) % 5) / 25, phase: i * 1.7,
      });
    }
    this.m = new THREE.Object3D();
    this.time = 0;
  }

  update(dt, slots) {
    this.time += dt;
    for (const p of this.crowd) {
      p.z += p.speed * dt;
      if (p.z > -2.6) p.z = -26;
      if (p.z < -26) p.z = -2.7;
      const step = this.time * Math.abs(p.speed) * 9 + p.phase;
      this.m.position.set(p.x, Math.abs(Math.sin(step)) * 0.05, p.z);
      this.m.rotation.set(0, p.speed > 0 ? 0 : Math.PI, Math.sin(step) * 0.05);
      this.m.scale.setScalar(p.scale);
      this.m.updateMatrix();
      this.sets[p.set].setMatrixAt(p.index, this.m.matrix);
    }
    for (const s of this.sets) s.instanceMatrix.needsUpdate = true;

    this.customers.forEach((v, i) => {
      const c = slots?.[i];
      v.group.visible = Boolean(c);
      if (!c) {
        v.id = null;
        return;
      }
      if (v.id !== c.id) {
        v.id = c.id;
        v.mesh.geometry = this.geometries[(c.id * 3 + i) % this.geometries.length];
      }
      const x = SLOT_X[i];
      const g = v.group;
      let bob = 0;
      if (c.phase === 'arriving') {
        const u = Math.min(1, c.t / NIGHT.walkIn);
        const e = 1 - (1 - u) ** 2;
        g.position.set(x * (0.4 + 0.6 * e), 0, -6 + (COUNTER_Z + 6) * e);
        g.rotation.y = 0;
        bob = Math.abs(Math.sin(c.t * 11)) * 0.07;
      } else if (c.phase === 'waiting') {
        const worry = 1 - c.patience / c.maxPatience;
        g.position.set(x, 0, COUNTER_Z);
        g.rotation.y = Math.sin(this.time * 1.3 + i) * 0.12 + (worry > 0.65 ? Math.sin(this.time * 14) * 0.09 : 0);
      } else {
        const u = Math.min(1, c.t / NIGHT.leave);
        const side = i === 0 ? -1 : 1;
        g.position.set(x + side * u * u * 1.1, 0, COUNTER_Z - u * u * 5);
        g.rotation.y = side * Math.min(1, u * 3) * 2.8;
        bob = c.mood === 'happy' && u < 0.35 ? Math.sin((u / 0.35) * Math.PI) * 0.35 : Math.abs(Math.sin(c.t * 12)) * 0.07;
      }
      v.mesh.position.y = bob;
    });
  }
}
