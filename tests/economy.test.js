import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, buyStock, changePrice, acceptance, buyUpgrade, closeNight } from '../src/game/economy.js';
import { Night } from '../src/game/night.js';

test('buying stock spends cash and stops at what you can afford', () => {
  const s = newState();
  assert.equal(buyStock(s, 'satay', 5), 5);
  assert.equal(s.cash, 2000);
  assert.equal(buyStock(s, 'satay', 50), 10);
  assert.equal(s.cash, 0);
  assert.equal(buyStock(s, 'sirap', 5), 0);
});

test('only stock bought today can be returned', () => {
  const s = newState();
  buyStock(s, 'apam', 3);
  assert.equal(buyStock(s, 'apam', -10), -3);
  assert.equal(s.stock.apam, 6);
  assert.equal(s.cash, 3000);
});

test('higher prices put more customers off, and prices stay in range', () => {
  const s = newState();
  assert.equal(acceptance(s, 'satay'), 1);
  changePrice(s, 'satay', 4);
  const dear = acceptance(s, 'satay');
  assert.ok(dear < 1 && dear > 0);
  changePrice(s, 'satay', 99);
  assert.equal(s.prices.satay, 1000);
  assert.equal(acceptance(s, 'satay'), 0);
  changePrice(s, 'satay', -99);
  assert.equal(s.prices.satay, 200);
});

test('upgrades need enough cash and stop at the last level', () => {
  const s = newState();
  assert.equal(buyUpgrade(s, 'burner'), false);
  s.cash = 50000;
  assert.ok(buyUpgrade(s, 'burner'));
  assert.ok(buyUpgrade(s, 'burner'));
  assert.equal(buyUpgrade(s, 'burner'), false);
  assert.equal(s.cash, 30000);
});

test('missing the rent ends the business', () => {
  const s = newState();
  s.cash = 500;
  assert.equal(closeNight(s, new Night(s)).bankrupt, true);
});

test('paying the rent moves to the next day', () => {
  const s = newState();
  const summary = closeNight(s, new Night(s));
  assert.equal(summary.bankrupt, false);
  assert.equal(s.cash, 1800);
  assert.equal(s.day, 2);
});

test('an upgrade cannot leave you with no stock and no money to buy any', () => {
  const s = newState();
  s.stock = { satay: 0, apam: 0, sirap: 0 };
  s.cash = 5000;
  assert.equal(buyUpgrade(s, 'lights'), false);
  assert.equal(s.cash, 5000);
  s.cash = 5050;
  assert.equal(buyUpgrade(s, 'lights'), true);
});
