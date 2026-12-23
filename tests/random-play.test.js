// Plays badly and at random, checking that the books always balance and nobody gets stuck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, buyStock, changePrice, buyUpgrade, closeNight, totalStock } from '../src/game/economy.js';
import { Night } from '../src/game/night.js';
import { ITEM_IDS } from '../src/config.js';

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('random play never breaks the rules or gets stuck', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const rng = seeded(seed * 7919);
    const any = (list) => list[Math.floor(rng() * list.length)];
    const s = newState();
    for (let day = 0; day < 12; day++) {
      for (let i = 0; i < 25; i++) {
        const roll = rng();
        if (roll < 0.6) buyStock(s, any(ITEM_IDS), any([1, 1, 1, 5, -1]));
        else if (roll < 0.85) changePrice(s, any(ITEM_IDS), any([1, -1]));
        else buyUpgrade(s, any(['burner', 'lights']));
        assert.ok(s.cash >= 0);
        assert.ok(totalStock(s) > 0 || s.cash >= 50, `stuck on day ${s.day}, seed ${seed}`);
      }
      const start = { ...s.stock };
      const cash = s.cash;
      const n = new Night(s, rng);
      let t = 0;
      for (; !n.done && t < 200; t += 0.1) {
        if (rng() < 0.25) n.cook(any(ITEM_IDS));
        if (rng() < 0.25) n.serve(Math.floor(rng() * 3));
        if (rng() < 0.03) n.throwSlipper();
        if (rng() < 0.0005) n.closeEarly();
        n.update(0.1);
        for (const id of ITEM_IDS) {
          assert.equal(s.stock[id] + n.used[id], start[id]);
          assert.ok(n.ready[id] >= 0 && n.ready[id] + n.cookingCount(id) <= 3);
          const owed = n.slots.flatMap((c) => (c && c.phase !== 'leaving' ? c.order : [])).filter((l) => l.item === id && !l.given).length;
          assert.ok(owed <= n.available(id), 'every order can be filled');
        }
      }
      assert.ok(n.done, 'the night ends');
      assert.equal(s.cash, cash + n.sales + n.tips);
      assert.ok(s.rep >= 0 && s.rep <= 100);
      if (closeNight(s, n).bankrupt) break;
    }
  }
});
