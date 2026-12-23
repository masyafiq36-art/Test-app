// The player's stall: grill, pan, drinks jug, and the finished food on display.
import * as THREE from 'three';
import { ball, box, tube, paint, merge, solid } from './geo.js';
import { ITEM_IDS, NIGHT } from '../config.js';
import { lampPoints } from './market.js';

const TOP = 1.02;
// Trays sit further from the camera than the cooking gear, so they spread wider on screen.
const TRAY_X = { satay: -0.84, apam: 0, sirap: 0.84 };
const COOK_X = { satay: -0.64, apam: 0, sirap: 0.6 };
const COOK_Z = 2.15;
const PANS = [[-0.15, 0], [0.15, 0], [0, 0.26]]; // x, z of each pan
const TRAY_Z = 1.5;

function sataySticks(cooked) {
  const p = [];
  for (let s = -1; s <= 1; s++) {
    p.push(paint(new THREE.CylinderGeometry(0.009, 0.009, 0.5, 5), '#ecd3a0', s * 0.075, 0.03, 0.04, Math.PI / 2));
    for (let k = 0; k < 4; k++) {
      p.push(box(0.055, 0.05, 0.075, cooked ? ['#b5561c', '#8a3a12'][k % 2] : '#e79a86', s * 0.075, 0.035, -0.16 + k * 0.085));
    }
  }
  return merge(p);
}
function apamPiece(cooked) {
  if (!cooked) return merge([tube(0.17, 0.17, 0.025, '#fbe7ae', 0, 0.02, 0), ball(0.03, '#f6c945', 0.05, 0.04, 0.02)]);
  // Folded half-moon with peanut filling.
  const half = (r, h, color, y) => paint(new THREE.CylinderGeometry(r, r, h, 14, 1, false, 0, Math.PI), color, -0.04, y, 0, 0, Math.PI / 2);
  return merge([half(0.19, 0.035, '#e8a93c', 0.025), half(0.175, 0.03, '#a8692a', 0.055), half(0.19, 0.035, '#f2bc52', 0.085)]);
}
function sirapCup(full) {
  const p = [tube(0.085, 0.065, 0.2, full ? '#ff3d6e' : '#e6ecf5', 0, 0.1, 0), tube(0.09, 0.088, 0.03, '#ffffff', 0, 0.21, 0)];
  if (full) p.push(paint(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 5), '#fff04a', 0.03, 0.28, 0, 0, 0, -0.2));
  return merge(p);
}
const FOOD = { satay: sataySticks, apam: apamPiece, sirap: sirapCup };

export class Counter {
  constructor(scene, glow) {
    const p = [];
    // Table with a red cloth, scalloped at the customer side.
    p.push(box(3.7, 0.08, 2.6, '#c22a35', 0, TOP - 0.04, 2.27));
    for (let i = 0; i < 13; i++) p.push(box(0.27, 0.3, 0.03, i % 2 ? '#ffd23b' : '#e23b2e', -1.68 + i * 0.28, TOP - 0.2, 0.97));
    for (const x of Object.values(TRAY_X)) {
      p.push(box(0.76, 0.035, 0.42, '#d8dee8', x, TOP + 0.015, TRAY_Z));
      p.push(box(0.7, 0.01, 0.36, '#3fa35a', x, TOP + 0.036, TRAY_Z)); // banana leaf
    }
    // Charcoal grill.
    p.push(box(0.58, 0.13, 0.44, '#3a3a46', COOK_X.satay, TOP + 0.065, COOK_Z));
    p.push(box(0.52, 0.02, 0.38, '#ff6a1f', COOK_X.satay, TOP + 0.132, COOK_Z));
    for (let i = 0; i < 7; i++) p.push(box(0.014, 0.014, 0.42, '#1d1d26', COOK_X.satay - 0.24 + i * 0.08, TOP + 0.155, COOK_Z));
    // Apam pans on a stove.
    p.push(box(0.6, 0.07, 0.62, '#59606f', COOK_X.apam, TOP + 0.035, COOK_Z + 0.11));
    for (const [x, z] of PANS) p.push(tube(0.14, 0.125, 0.05, '#23232c', x, TOP + 0.095, COOK_Z + z));
    // Drinks jug.
    p.push(tube(0.14, 0.14, 0.3, '#ff3d6e', COOK_X.sirap + 0.14, TOP + 0.15, COOK_Z));
    p.push(tube(0.15, 0.15, 0.04, '#fff3dc', COOK_X.sirap + 0.14, TOP + 0.31, COOK_Z));
    p.push(box(0.04, 0.04, 0.05, '#ffd23b', COOK_X.sirap - 0.01, TOP + 0.09, COOK_Z));
    scene.add(new THREE.Mesh(merge(p), solid));

    // Food meshes are created once and shown or hidden.
    this.ready = {};
    this.cooking = {};
    for (const id of ITEM_IDS) {
      const raw = FOOD[id](false);
      const done = FOOD[id](true);
      this.ready[id] = Array.from({ length: NIGHT.trayMax }, (_, i) =>
        this.piece(scene, done, TRAY_X[id] + (i - 1) * 0.23, TOP + 0.045, TRAY_Z));
      this.cooking[id] = Array.from({ length: NIGHT.trayMax }, (_, i) => {
        const x = COOK_X[id] + { satay: (i - 1) * 0.18, apam: PANS[i][0], sirap: [-0.1, -0.24, -0.38][i] }[id];
        const y = TOP + { satay: 0.155, apam: 0.115, sirap: 0 }[id];
        const z = COOK_Z + (id === 'apam' ? PANS[i][1] : 0);
        const pair = { raw: this.piece(scene, raw, x, y, z), done: this.piece(scene, done, x, y, z) };
        pair.raw.scale.setScalar(0.72);
        pair.done.scale.setScalar(0.72);
        return pair;
      });
    }

    // Fairy lights: along the counter from the start, then overhead strings per upgrade.
    const palette = ['#ffe14a', '#ff5a8a', '#58e0d0'];
    this.strings = [0, 1, 2].map((s) => {
      const lamps = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const sag = Math.sin(u * Math.PI);
        lamps.push(s === 0
          ? [-1.7 + u * 3.4, TOP + 0.03, 1.0, palette[i % 3], 0.26]
          : [-1.7 + u * 3.4, 3.35 + s * 0.22 - sag * 0.35, 1.0, palette[(i + s) % 3], 0.42]);
      }
      const points = lampPoints(lamps, glow);
      scene.add(points);
      return points;
    });

    this.puffs = Array.from({ length: 10 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#d9cfe6', transparent: true, opacity: 0, depthWrite: false }));
      scene.add(s);
      return { s, t: i / 10, x: ((i * 7) % 10) / 10 - 0.5 };
    });
    this.heat = 0;
  }

  piece(scene, geometry, x, y, z) {
    const m = new THREE.Mesh(geometry, solid);
    m.position.set(x, y, z);
    m.visible = false;
    m.userData.y = y;
    scene.add(m);
    return m;
  }

  update(dt, night, lightsLevel) {
    this.strings.forEach((s, i) => (s.visible = i <= lightsLevel));
    for (const id of ITEM_IDS) {
      this.ready[id].forEach((m, i) => {
        const show = i < (night?.ready[id] ?? 0);
        if (show && !m.visible) m.scale.setScalar(0.3);
        m.visible = show;
        m.scale.lerp(ONE, Math.min(1, dt * 14)); // pop in
      });
      const jobs = night?.jobs.filter((j) => j.item === id) ?? [];
      this.cooking[id].forEach(({ raw, done }, i) => {
        const job = jobs.find((j) => j.spot === i);
        const u = job ? job.t / job.dur : -1;
        raw.visible = u >= 0 && u < 0.6;
        done.visible = u >= 0.6;
        const jiggle = u >= 0 && id !== 'sirap' ? Math.sin(u * 60) * 0.004 : 0;
        raw.position.y = raw.userData.y + jiggle;
        done.position.y = done.userData.y + jiggle;
      });
    }
    const grilling = night?.jobs.some((j) => j.item === 'satay') ? 1 : 0;
    this.heat += (grilling - this.heat) * Math.min(1, dt * 3);
    for (const p of this.puffs) {
      p.t = (p.t + dt * 0.45) % 1;
      p.s.visible = this.heat > 0.03;
      p.s.position.set(COOK_X.satay + p.x * 0.6 + Math.sin(p.t * 5 + p.x * 9) * 0.08, TOP + 0.25 + p.t * 1.2, COOK_Z - p.t * 0.35);
      p.s.scale.setScalar(0.25 + p.t * 0.65);
      p.s.material.opacity = Math.sin(p.t * Math.PI) * 0.26 * this.heat;
    }
  }
}
const ONE = new THREE.Vector3(1, 1, 1);
