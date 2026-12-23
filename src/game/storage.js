// LocalStorage can be missing or blocked (private tabs, embedded pages), so never let it throw.
import { newState } from './economy.js';

const SAVE = 'pasar-malam.save';
const SETTINGS = 'pasar-malam.settings';

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const sameShape = (value, model) =>
  Object.keys(model).every((k) =>
    typeof model[k] === 'object'
      ? value[k] && typeof value[k] === 'object' && sameShape(value[k], model[k])
      : Number.isFinite(value[k]));

/** The saved game, or null if there is none or it is damaged. */
export function loadGame() {
  const saved = read(SAVE);
  const model = newState();
  return saved && saved.version === model.version && sameShape(saved, model) ? saved : null;
}

export const saveGame = (state) => write(SAVE, state);
export function clearGame() {
  try {
    localStorage.removeItem(SAVE);
  } catch { /* nothing saved */ }
}

export const loadSettings = () => ({ sound: true, fps: false, ...read(SETTINGS) });
export const saveSettings = (settings) => write(SETTINGS, settings);
