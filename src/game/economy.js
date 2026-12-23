// Between-nights business rules. Plain functions on the save state; no DOM, no 3D.
import { ITEMS, ITEM_IDS, START, UPGRADES, PRICE_STEP, MAX_STOCK, rentFor } from '../config.js';

const each = (fn) => Object.fromEntries(ITEM_IDS.map((id) => [id, fn(id)]));

export function newState() {
  return {
    version: 1,
    day: 1,
    cash: START.cash,
    rep: START.rep,
    stock: each(() => START.stock),
    bought: each(() => 0), // bought today, so it can still be returned
    prices: each((id) => ITEMS[id].price),
    upgrades: { burner: 0, lights: 0 },
    bestNight: 0,
  };
}

/** Buy (n > 0) or return (n < 0) stock. Clamps to what is possible; returns units moved. */
export function buyStock(state, id, n) {
  const { cost } = ITEMS[id];
  const max = Math.min(Math.floor(state.cash / cost), MAX_STOCK - state.stock[id]);
  const min = -Math.min(state.bought[id], state.stock[id]);
  const moved = Math.max(min, Math.min(n, Math.max(0, max)));
  state.stock[id] += moved;
  state.bought[id] += moved;
  state.cash -= moved * cost;
  return moved;
}

export function changePrice(state, id, steps) {
  const { cost, price } = ITEMS[id];
  const next = state.prices[id] + steps * PRICE_STEP;
  state.prices[id] = Math.max(cost, Math.min(price * 2, next));
}

/** Most a customer will pay, given luck in 0..1. A good name lets you charge a bit more. */
export const willingToPay = (id, rep, luck) =>
  ITEMS[id].price * (0.95 + luck * 0.55 + (rep / 100) * 0.2);

/** Share of customers (0..1) who accept today's price. */
export function acceptance(state, id) {
  const luck = (state.prices[id] / ITEMS[id].price - 0.95 - (state.rep / 100) * 0.2) / 0.55;
  return 1 - Math.max(0, Math.min(1, luck));
}

export function upgradeCost(state, id) {
  return UPGRADES[id].levels[state.upgrades[id]] ?? null;
}

const cheapestStock = Math.min(...ITEM_IDS.map((id) => ITEMS[id].cost));

/** With nothing to sell, keep back enough to buy something, or the game could not continue. */
export function canUpgrade(state, id) {
  const cost = upgradeCost(state, id);
  const keep = totalStock(state) ? 0 : cheapestStock;
  return cost !== null && state.cash >= cost + keep;
}

export function buyUpgrade(state, id) {
  const cost = upgradeCost(state, id);
  if (!canUpgrade(state, id)) return false;
  state.cash -= cost;
  state.upgrades[id] += 1;
  return true;
}

export const totalStock = (state) => ITEM_IDS.reduce((n, id) => n + state.stock[id], 0);

/** Pay rent and move to the next day. Returns the night's summary. */
export function closeNight(state, night) {
  const rent = rentFor(state.day);
  state.cash -= rent;
  const stockCost = ITEM_IDS.reduce((sum, id) => sum + night.used[id] * ITEMS[id].cost, 0);
  const profit = night.sales + night.tips - stockCost - rent;
  const isBest = profit > state.bestNight;
  if (isBest) state.bestNight = profit;

  const bankrupt = state.cash < 0 || (totalStock(state) === 0 && state.cash < cheapestStock);
  const summary = {
    day: state.day, sales: night.sales, tips: night.tips, stockCost, rent, profit, isBest, bankrupt,
    served: night.served, missed: night.missed, pricey: night.pricey, soldOut: night.soldOut,
  };
  state.day += 1;
  state.bought = each(() => 0);
  return summary;
}
