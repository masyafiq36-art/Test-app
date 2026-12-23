// The lane: ground, rows of stalls, string lights, skyline. Static, so it is merged hard.
import * as THREE from 'three';
import { box, ball, tube, paint, merge, solid } from './geo.js';

const STALL_GAP = 3.1;
const ROWS = 8;
const LANE = 2.35; // half the lane width, to the front edge of the stalls

const STALLS = [
  { sign: 'AYAM PERCIK', canopy: ['#e23b2e', '#fff3dc'], goods: ['#c2571a', '#8f3511', '#e08a2c'] },
  { sign: 'MURTABAK', canopy: ['#1f6fd0', '#fff3dc'], goods: ['#e0b04a', '#c98a2b', '#f0d080'] },
  { sign: 'KEROPOK LEKOR', canopy: ['#f2b61f', '#d8342b'], goods: ['#b98a5a', '#d9b27c', '#8a5c34'] },
  { sign: 'BUAH POTONG', canopy: ['#1fa05a', '#fff3dc'], goods: ['#ff5a4d', '#ffd23b', '#7ed957'] },
  { sign: 'KUIH-MUIH', canopy: ['#e8488f', '#fff3dc'], goods: ['#5fc96b', '#ff8fc0', '#ffffff'] },
  { sign: 'NASI LEMAK', canopy: ['#13958f', '#ffd23b'], goods: ['#3c8f4a', '#f4f1e2', '#d1402b'] },
  { sign: 'AIR BALANG', canopy: ['#7a45c8', '#fff3dc'], goods: ['#ff4f7b', '#ffb52e', '#4fd0e0'] },
  { sign: 'BAJU MURAH', canopy: ['#e8641e', '#fff3dc'], goods: ['#3f7fe0', '#f04f6a', '#ffe14a'] },
];
export const LAMP_COLORS = ['#ffb347', '#ffd27a', '#ff9a4d', '#ffe3a3'];

const stallPlace = (i) => ({
  side: i % 2 ? 1 : -1,
  z: -1.9 - Math.floor(i / 2) * STALL_GAP,
});

function stallParts(kind) {
  const parts = [];
  const W = 2.7;
  const D = 1.7;
  // Built facing +z, front edge at z = 0.
  parts.push(box(W, 0.86, 1.0, kind.canopy[0], 0, 0.43, -0.6));
  parts.push(box(W + 0.08, 0.06, 1.1, '#e9d9bd', 0, 0.89, -0.6));
  for (const x of [-W / 2, W / 2]) {
    for (const z of [0, -D]) parts.push(box(0.05, 2.5, 0.05, '#9aa0ad', x, 1.25, z));
  }
  parts.push(box(W, 1.5, 0.04, '#3a2b4f', 0, 1.6, -D));

  // Striped canopy with a hanging fringe.
  const stripes = 9;
  const w = (W + 0.4) / stripes;
  for (let s = 0; s < stripes; s++) {
    const x = -(W + 0.4) / 2 + w * (s + 0.5);
    const color = kind.canopy[s % 2];
    parts.push(box(w, 0.04, 1.35, color, x, 2.72, -0.42, 0.32));
    parts.push(box(w, 0.04, 1.1, color, x, 2.76, -1.42, -0.32));
    parts.push(box(w * 0.98, 0.24, 0.03, color, x, 2.4, 0.23));
  }
  // Goods in trays.
  for (let t = 0; t < 4; t++) {
    const x = -W / 2 + 0.38 + t * 0.65;
    parts.push(box(0.56, 0.06, 0.72, '#6f7687', x, 0.95, -0.55));
    const color = kind.goods[t % kind.goods.length];
    for (let k = 0; k < 6; k++) {
      parts.push(paint(new THREE.IcosahedronGeometry(0.115, 0), color,
        x - 0.14 + (k % 2) * 0.28, 1.05, -0.8 + Math.floor(k / 2) * 0.25, k, k * 2));
    }
  }
  // Seller behind the table.
  parts.push(tube(0.2, 0.27, 0.75, kind.goods[0], 0.4, 1.2, -1.3));
  parts.push(ball(0.17, '#b87a50', 0.4, 1.75, -1.3));
  parts.push(ball(0.18, '#22181c', 0.4, 1.8, -1.33));
  return parts;
}

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const h = c.height / STALLS.length;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  STALLS.forEach((s, i) => {
    ctx.fillStyle = i % 2 ? '#fff04a' : '#fff8e6';
    ctx.fillRect(0, i * h, 512, h);
    ctx.fillStyle = '#d8232a';
    ctx.fillRect(0, i * h, 512, 9);
    ctx.fillRect(0, (i + 1) * h - 9, 512, 9);
    ctx.fillStyle = i % 2 ? '#c4161c' : '#16337f';
    ctx.font = '58px Bungee, sans-serif';
    ctx.fillText(s.sign, 256, (i + 0.54) * h, 470);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Ground with pools of light painted in, which is far cheaper than real lights. */
function groundTexture(width, length, nearZ) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2b2440';
  ctx.fillRect(0, 0, 512, 1024);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,190,.05)' : 'rgba(10,5,25,.14)';
    ctx.fillRect(rand() * 512, rand() * 1024, 1 + rand() * 4, 1 + rand() * 3);
  }
  ctx.globalCompositeOperation = 'lighter';
  const pool = (x, z, r, color, a) => {
    const px = ((x + width / 2) / width) * 512;
    const py = ((z - (nearZ - length)) / length) * 1024;
    const sx = 512 / width;
    const sy = 1024 / length;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(sx, sy);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  };
  for (let i = 0; i < ROWS * 2; i++) {
    const { side, z } = stallPlace(i);
    pool(side * (LANE - 0.5), z, 2.3, LAMP_COLORS[i % 4], 0.62);
    pool(side * 1.1, z + 0.4, 0.8, STALLS[i % STALLS.length].canopy[0], 0.4);
  }
  pool(0, 0.2, 3, '#ffb45e', 0.6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function skyline() {
  const parts = [];
  const far = -34;
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) {
    const h = 3 + rand() * 6;
    const x = -17 + i * 2;
    parts.push(box(1.9, h, 1, '#3c2a63', x, h / 2, far));
    for (let k = 0; k < 7; k++) {
      parts.push(box(0.16, 0.22, 0.05, rand() > 0.4 ? '#ffc46b' : '#8a6fc0',
        x - 0.65 + rand() * 1.3, 1 + rand() * (h - 1.4), far + 0.53));
    }
  }
  // Twin towers and the telecom tower.
  for (const x of [-1.05, 1.05]) {
    [[0.72, 9], [0.56, 12], [0.4, 14], [0.2, 15.5], [0.04, 18]].forEach(([r, top], n) =>
      parts.push(tube(r, r, top, n % 2 ? '#8d7cc8' : '#6f5fb0', x, top / 2, far - 1)));
  }
  parts.push(box(1.6, 0.2, 0.3, '#a898e0', 0, 6.6, far - 1));
  parts.push(tube(0.13, 0.26, 11, '#5f4f9c', 5.6, 5.5, far - 1));
  parts.push(ball(0.75, '#8d7cc8', 5.6, 11, far - 1));
  parts.push(tube(0.02, 0.09, 3.4, '#8d7cc8', 5.6, 13, far - 1));
  return merge(parts);
}

function sky() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#141038');
  g.addColorStop(0.35, '#35206b');
  g.addColorStop(0.6, '#8a3a7c');
  g.addColorStop(0.78, '#e8714f');
  g.addColorStop(1, '#ffb45e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 44),
    new THREE.MeshBasicMaterial({ map: t, fog: false, depthWrite: false }),
  );
  mesh.position.set(0, 17, -40);
  mesh.renderOrder = -1;
  return mesh;
}

export function buildMarket(scene, glow) {
  scene.add(sky());

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 42),
    new THREE.MeshBasicMaterial({ map: groundTexture(16, 42, 5) }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = 5 - 21;
  scene.add(ground);

  const towers = new THREE.Mesh(skyline(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  scene.add(towers);

  const stalls = [];
  const signs = [];
  const lamps = []; // [x, y, z, color, size]
  for (let i = 0; i < ROWS * 2; i++) {
    const { side, z } = stallPlace(i);
    const kindIndex = (i * 3 + (i >> 2)) % STALLS.length;
    const m = new THREE.Matrix4().makeRotationY(-side * Math.PI / 2).setPosition(side * LANE, 0, z);
    stalls.push(merge(stallParts(STALLS[kindIndex])).applyMatrix4(m));

    const sign = new THREE.PlaneGeometry(1.85, 0.45);
    const v1 = 1 - kindIndex / STALLS.length;
    const v0 = v1 - 1 / STALLS.length;
    sign.attributes.uv.setXY(0, 0, v1).setXY(1, 1, v1).setXY(2, 0, v0).setXY(3, 1, v0);
    // Turned towards the viewer so they can be read down the lane.
    sign.applyMatrix4(new THREE.Matrix4().makeRotationY(-side * 0.85).setPosition(side * (LANE + 0.3), 3.2, z - 0.2));
    signs.push(sign);
    lamps.push([side * (LANE + 0.35), 2.15, z - 0.6, LAMP_COLORS[i % 4], 1.5], [side * (LANE + 0.35), 2.15, z + 0.6, LAMP_COLORS[(i + 1) % 4], 1.5]);
  }
  scene.add(new THREE.Mesh(merge(stalls), solid));
  scene.add(new THREE.Mesh(merge(signs), new THREE.MeshBasicMaterial({ map: signTexture() })));

  // String lights sagging across the lane.
  const wire = [];
  for (let s = 0; s < 9; s++) {
    const z = -1.6 - s * 2.9;
    let prev = null;
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      const p = new THREE.Vector3(-3 + u * 6, 4.5 - Math.sin(u * Math.PI) * 0.75, z + (s % 2 ? 1 : -1) * (u - 0.5) * 1.4);
      if (prev) wire.push(prev, p);
      if (k > 0 && k < 12) lamps.push([p.x, p.y - 0.07, p.z, ['#ffd27a', '#ff6f61', '#6fe3d2', '#ffe14a'][k % 4], 0.62]);
      prev = p;
    }
  }
  scene.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(wire),
    new THREE.LineBasicMaterial({ color: '#1a1230' }),
  ));
  scene.add(lampPoints(lamps, glow));
}

/** All glows in one draw call, each with its own size and colour. */
export function lampPoints(lamps, glow) {
  const g = new THREE.BufferGeometry();
  const color = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.slice(0, 3)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(lamps.flatMap((l) => color.set(l[3]).toArray()), 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(lamps.map((l) => l[4]), 1));
  const material = new THREE.PointsMaterial({
    map: glow, size: 1, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('uniform float size;', 'attribute float size;');
  };
  return new THREE.Points(g, material);
}
