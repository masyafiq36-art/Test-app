// Wires rules, 3D, interface and sound together, and runs the frame loop.
import './ui/style.css';
import { ITEMS } from './config.js';
import { newState, buyStock, changePrice, buyUpgrade, closeNight } from './game/economy.js';
import { Night } from './game/night.js';
import { loadGame, saveGame, clearGame, loadSettings, saveSettings } from './game/storage.js';
import { UI, rm } from './ui/ui.js';
import { Sound } from './audio.js';
import { World } from './scene/world.js';

const settings = loadSettings();
const sound = new Sound(settings.sound);
let state = loadGame();
let night = null;
let paused = false;
let world = null;

const NOTES = { pricey: 'Too pricey!', soldOut: 'Sold out!' };
const REFUSALS = { full: 'All 3 spaces full', empty: 'None left' };

function goPrep() {
  night = null;
  ui.setNightVisible(false);
  ui.prep(state);
}

function start(fresh) {
  state = fresh;
  night = null;
  paused = false;
  saveGame(state);
  goPrep();
}

const ui = new UI({
  resume: goPrep,
  fresh: (_id, _n, button) => {
    // A second tap protects an existing save.
    if (button?.classList.contains('plain') && !button.dataset.sure) {
      button.dataset.sure = '1';
      button.textContent = `Tap again to erase day ${state.day}`;
      return;
    }
    start(newState());
  },
  restart: (_id, _n, button) => {
    if (!button.dataset.sure) {
      button.dataset.sure = '1';
      button.textContent = 'Tap again to erase your progress';
      return;
    }
    start(newState());
  },
  stock: (id, n) => { buyStock(state, id, n); saveGame(state); ui.prep(state); },
  price: (id, n) => { changePrice(state, id, n); saveGame(state); ui.prep(state); },
  upgrade: (id) => {
    if (buyUpgrade(state, id)) sound.play('sold');
    saveGame(state);
    ui.prep(state);
  },
  open: () => {
    saveGame(state); // leaving mid-night returns here
    night = new Night(state);
    paused = false;
    ui.hide();
    ui.setNightVisible(true);
    sound.play('open');
  },
  next: goPrep,
  pause: () => pause(),
  unpause: () => { paused = false; ui.hide(); },
  closeEarly: () => { night.closeEarly(); paused = false; ui.hide(); },
  toggle: (id) => {
    settings[id] = !settings[id];
    saveSettings(settings);
    sound.enabled = settings.sound;
    sound.unlock();
    ui.paused(settings);
  },
  cook: (item) => {
    if (!night || paused) return;
    const result = night.cook(item);
    if (result === 'ok') return;
    ui.refuse(item);
    sound.play('no');
    if (REFUSALS[result]) ui.note(`${ITEMS[item].name}: ${REFUSALS[result]}`);
  },
  serve: (slot) => {
    if (!night || paused) return;
    if (night.serve(slot) === 'none') {
      const line = night.slots[slot]?.order.find((l) => !l.given);
      if (line) ui.refuse(line.item);
      sound.play('no');
    }
  },
});

function pause() {
  if (!night || paused) return;
  paused = true;
  ui.paused(settings);
}

function react(events) {
  for (const e of events) {
    sound.play(e.type);
    const at = world?.anchors[e.slot];
    if (e.type === 'sold') ui.float(`+${rm(e.amount)}`, at.x, at.y, 'money');
    else if (e.type === 'missed') ui.float('Too slow!', at.x, at.y, 'bad');
    else if (NOTES[e.type]) ui.note(`${ITEMS[e.item].name}: ${NOTES[e.type]}`);
    else if (e.type === 'closed') {
      const summary = closeNight(state, night);
      night = null;
      ui.setNightVisible(false);
      ui.summary(summary, state);
      if (summary.bankrupt) clearGame();
      else saveGame(state);
    }
  }
}

/** First night: point at the next useful tap until the player has the rhythm. */
function coach() {
  if (!night || state.day > 1 || night.served >= 3) {
    ui.hint('');
    ui.highlight(null);
    return;
  }
  const waiting = night.slots.filter((c) => c?.phase === 'waiting');
  if (!waiting.length) {
    ui.hint(night.served ? '' : 'Your first customer is on the way');
    ui.highlight(null);
    return;
  }
  if (waiting.some((c) => c.order.some((l) => !l.given && night.ready[l.item]))) {
    ui.hint('Ready! Tap the customer to serve');
    ui.highlight(null);
    return;
  }
  const need = waiting.flatMap((c) => c.order).find((l) => !l.given && !night.cookingCount(l.item));
  ui.hint(need ? `They want ${ITEMS[need.item].name.toLowerCase()}. Tap it to cook` : 'Cooking…');
  ui.highlight(need?.item ?? null);
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000;
  last = now;
  world.measure(real);
  const dt = Math.min(real, 0.1);
  if (night && !paused) {
    night.update(dt);
    react(night.takeEvents());
  }
  world.update(paused ? 0 : dt, night, state?.upgrades.lights ?? 0);
  if (night) {
    ui.updateNight(night, state, world.anchors);
    coach();
  }
  ui.fps(settings.fps ? world.fps : null);
  world.render();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('pointerdown', () => sound.unlock(), { passive: true });
addEventListener('pointerup', () => sound.unlock(), { passive: true });
document.addEventListener('gesturestart', (e) => e.preventDefault()); // no pinch zoom mid-game
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && night) paused ? ui.on.unpause() : pause();
});

async function boot() {
  ui.title(state);
  // Shop signs are drawn with this font, so have it ready first.
  await Promise.race([
    document.fonts.load('40px Bungee'),
    new Promise((r) => setTimeout(r, 1500)),
  ]).catch(() => {});
  const canvas = document.getElementById('view');
  try {
    world = new World(canvas);
  } catch (err) {
    console.error(err);
    ui.show('<div class="receipt"><h2>3D isn’t available</h2><p>This browser couldn’t start 3D graphics. Close other tabs and reload the page.</p></div>', 'over');
    return;
  }
  // Tapping the customer works as well as tapping their order card.
  canvas.addEventListener('pointerdown', (e) => {
    if (!night || paused) return;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const slot = world.anchors.findIndex((a) => Math.abs(a.x - x) < r.width * 0.12 && y > a.y - 10 && y < a.y + r.height * 0.3);
    if (slot >= 0 && night.slots[slot]?.phase === 'waiting') ui.on.serve(slot);
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause(); });
  requestAnimationFrame((t) => { last = t; frame(t); });
}
boot();

// For automated tests during development only; removed from production builds.
if (import.meta.env.DEV) {
  window.__game = { get state() { return state; }, get night() { return night; }, get world() { return world; } };
}
