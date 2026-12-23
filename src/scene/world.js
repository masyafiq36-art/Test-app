// Renderer, camera and frame quality. Owns everything three.js.
import * as THREE from 'three';
import { glowTexture } from './geo.js';
import { buildMarket } from './market.js';
import { People, SLOT_X, COUNTER_Z } from './people.js';
import { Counter } from './counter.js';

const PIXEL_RATIOS = [2, 1.5, 1.2, 1];

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#5b2f66', 9, 36);
    this.scene.background = new THREE.Color('#141038');
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 80);

    this.scene.add(new THREE.HemisphereLight('#ffd9b0', '#6a4a8f', 2.5));
    const front = new THREE.DirectionalLight('#ffca8a', 1.7);
    front.position.set(1.5, 4, 6);
    this.scene.add(front);

    const glow = glowTexture();
    buildMarket(this.scene, glow);
    this.people = new People(this.scene);
    this.counter = new Counter(this.scene, glow);

    this.quality = 0;
    this.slow = 0;
    this.fpsBefore = 0;
    this.settled = false;
    this.frames = 0;
    this.elapsed = 0;
    this.fps = 0;
    this.time = 0;
    this.v = new THREE.Vector3();
    this.anchors = SLOT_X.map(() => ({ x: 0, y: 0 }));
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIOS[this.quality]));
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Keep the whole counter in view on narrow phones; don't zoom in too far on wide screens.
    const needed = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20.5)) / aspect);
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(needed), 40, 82);
    this.camera.updateProjectionMatrix();
  }

  /** Lower the resolution if the phone can't keep up. */
  measure(realDt) {
    if (realDt > 0.25) return; // tab was in the background
    this.frames += 1;
    this.elapsed += realDt;
    if (this.elapsed < 1.5) return;
    this.fps = Math.round(this.frames / this.elapsed);
    this.frames = this.elapsed = 0;
    if (this.settled) return;
    if (this.fpsBefore && this.fps < this.fpsBefore * 1.1) {
      // Lowering it didn't help (Low Power Mode caps phones at 30), so sharpen again and stop.
      this.quality -= 1;
      this.settled = true;
      this.resize();
      return;
    }
    this.fpsBefore = 0;
    this.slow = this.fps < 45 ? this.slow + 1 : 0;
    if (this.slow >= 2 && this.quality < PIXEL_RATIOS.length - 1) {
      this.slow = 0;
      this.fpsBefore = this.fps;
      this.quality += 1;
      this.resize();
    }
  }

  update(dt, night, lightsLevel) {
    this.time += dt;
    this.people.update(dt, night?.slots);
    this.counter.update(dt, night, lightsLevel);
    const sway = Math.sin(this.time * 0.35) * 0.05;
    this.camera.position.set(sway, 2.75, 5.1);
    this.camera.lookAt(sway * 0.4, this.camera.aspect < 0.8 ? 1.95 : 1.55, 0);
    this.camera.updateMatrixWorld();
    // Screen position just above each customer's head, for order cards.
    SLOT_X.forEach((x, i) => {
      this.v.set(x, 2.08, COUNTER_Z).project(this.camera);
      this.anchors[i].x = (this.v.x * 0.5 + 0.5) * this.width;
      this.anchors[i].y = (-this.v.y * 0.5 + 0.5) * this.height;
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
