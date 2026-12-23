// Helpers for building low-poly shapes and merging them into single draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tmp = new THREE.Color();

/** Paint a geometry one colour (vertex colours) and optionally place it. */
export function paint(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  tmp.set(color);
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) tmp.toArray(colors, i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
  return g;
}

export const box = (w, h, d, color, ...at) => paint(new THREE.BoxGeometry(w, h, d), color, ...at);
export const ball = (r, color, ...at) => paint(new THREE.SphereGeometry(r, 10, 8), color, ...at);
export const tube = (r1, r2, h, color, ...at) => paint(new THREE.CylinderGeometry(r1, r2, h, 12), color, ...at);

export const merge = (parts) => mergeGeometries(parts);

export const solid = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Soft round light sprite, shared by all glows. */
export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,.75)');
  g.addColorStop(0.45, 'rgba(255,255,255,.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
