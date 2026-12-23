import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, closeNight, buyStock } from '../src/game/economy.js';
import { Night } from '../src/game/night.js';
import { ITEMS, ITEM_IDS, MAKCIK } from '../src/config.js';

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const run = (night, seconds, each) => {
  for (let t = 0; t < seconds && !night.done; t += 0.1) {
    each?.(night);
    night.update(0.1);
  }
};
const until = (night, cond) => run(night, 60, (n) => { if (cond(n)) throw 'found'; });
const waitFor = (night, cond) => { try { until(night, cond); } catch (e) { if (e !== 'found') throw e; } assert.ok(cond(night)); };

test('cooking uses stock and finishes on time', () => {
  const s = newState();
  const n = new Night(s, seeded(1));
  assert.equal(n.cook('satay'), 'ok');
  assert.equal(n.cook('sirap'), 'ok');
  assert.equal(s.stock.satay, 5);
  run(n, 1.8);
  assert.equal(n.ready.sirap, 1);
  assert.equal(n.ready.satay, 0);
  run(n, 4);
  assert.equal(n.ready.satay, 1);
});

test('every station has its own three spaces, so drinks never block the stove', () => {
  const n = new Night(newState(), seeded(1));
  for (const id of ITEM_IDS) {
    for (let i = 0; i < 3; i++) assert.equal(n.cook(id), 'ok', `${id} ${i + 1}`);
    assert.equal(n.cook(id), 'full');
  }
});

test('food keeps its own space on the station until it is done', () => {
  const n = new Night(newState(), seeded(1));
  n.cook('satay');
  run(n, 2);
  n.cook('satay');
  run(n, 3.5); // first one done, second still cooking
  assert.deepEqual(n.jobs.map((j) => j.spot), [1]);
  n.cook('satay');
  assert.deepEqual(n.jobs.map((j) => j.spot), [1, 0]);
});

test('a hotter stove cooks food faster but does not change drinks', () => {
  const s = newState();
  s.upgrades.burner = 1;
  const n = new Night(s, seeded(1));
  n.cook('satay');
  n.cook('sirap');
  assert.equal(n.jobs[0].dur, 4);
  assert.equal(n.jobs[1].dur, ITEMS.sirap.cook);
});

test('cooking is refused when stock is empty or the tray is full', () => {
  const s = newState();
  const n = new Night(s, seeded(1));
  n.ready.apam = 3;
  assert.equal(n.cook('apam'), 'full');
  s.stock.satay = 0;
  assert.equal(n.cook('satay'), 'empty');
});

test('serving a waiting customer pays the order plus a tip when quick', () => {
  const s = newState();
  const n = new Night(s, seeded(3));
  waitFor(n, () => n.slots.some((c) => c?.phase === 'waiting'));
  const slot = n.slots.findIndex((c) => c?.phase === 'waiting');
  const { item } = n.slots[slot].order[0];
  assert.equal(n.serve(slot), 'none');
  n.ready[item] = 1;
  const cash = s.cash;
  assert.equal(n.serve(slot), 'done');
  assert.equal(s.cash, cash + ITEMS[item].price + 50);
  assert.equal(n.serve(slot), 'none', 'cannot be paid twice');
});

test('a two-item order can be served in parts', () => {
  const s = newState();
  const n = new Night(s, seeded(3));
  n.slots[0] = {
    id: 99, phase: 'waiting', t: 0, patience: 10, maxPatience: 10,
    order: [{ item: 'satay', price: 500, given: false }, { item: 'sirap', price: 200, given: false }],
  };
  n.ready.sirap = 1;
  assert.equal(n.serve(0), 'part');
  assert.equal(n.sales, 0);
  n.ready.satay = 1;
  assert.equal(n.serve(0), 'done');
  assert.equal(n.sales, 700);
});

test('ignored customers leave, reputation falls, and the night still ends', () => {
  const s = newState();
  const n = new Night(s, seeded(5));
  run(n, 200);
  assert.ok(n.done);
  assert.ok(n.missed > 3);
  assert.equal(n.served, 0);
  assert.ok(s.rep < 40);
});

test('customers never order food that cannot be supplied', () => {
  const s = newState();
  s.stock = { satay: 1, apam: 0, sirap: 0 };
  const n = new Night(s, seeded(8));
  run(n, 12);
  const wanted = n.slots.flatMap((c) => c?.order ?? []);
  assert.ok(wanted.length <= 1);
  assert.ok(n.soldOut > 0);
});

// A steady player who reacts every 0.6 s should profit; doing nothing should not.
function playDays(seed, days) {
  const s = newState();
  const rng = seeded(seed);
  const profits = [];
  for (let d = 0; d < days; d++) {
    for (const id of ['satay', 'apam', 'sirap']) {
      while (s.stock[id] < 10 && s.cash > 1300) if (!buyStock(s, id, 1)) break;
    }
    const n = new Night(s, rng);
    let think = 0;
    run(n, 200, () => {
      if ((think -= 0.1) > 0) return;
      think = 0.6;
      if (n.throwSlipper()) return;
      for (let i = 0; i < 3; i++) if (n.serve(i) !== 'none') return;
      const want = n.slots.flatMap((c) => (c && c.phase !== 'leaving' ? c.order.filter((l) => !l.given).map((l) => l.item) : []));
      const need = ITEM_IDS.find((id) => want.filter((w) => w === id).length > n.ready[id] + n.cookingCount(id));
      if (need) n.cook(need);
    });
    const r = closeNight(s, n);
    profits.push(r.profit);
    if (r.bankrupt) break;
  }
  return { s, profits };
}

test('balance: a steady player stays in business for a week', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { s, profits } = playDays(seed, 7);
    if (process.env.BALANCE) console.log(profits.map((p) => p / 100), 'cash', s.cash / 100, 'rep', s.rep);
    assert.equal(profits.length, 7);
    assert.ok(profits[0] > 0, 'first night is profitable');
  }
});

const visit = (day = 1) => {
  const s = newState();
  s.day = day;
  const n = new Night(s, seeded(4));
  waitFor(n, () => n.makcik?.phase === 'blocking');
  return n;
};

test('nobody reaches the counter while Makcik Bawang is there', () => {
  const n = visit();
  const there = n.slots.map((c) => (c?.phase === 'waiting' ? c.id : null));
  run(n, 9, () => n.slots.forEach((c, i) => {
    if (c?.phase === 'waiting') assert.equal(c.id, there[i], 'no new customer gets through');
  }));
  assert.ok(n.slots.some((c) => c?.held), 'customers are stuck behind her');
  assert.equal(n.makcik.phase, 'blocking', 'she does not leave by herself');
});

test('a slipper sends her away and the stuck customers come through', () => {
  const n = visit();
  waitFor(n, () => n.slots.some((c) => c?.held));
  const { id } = n.slots.find((c) => c?.held);
  assert.equal(n.throwSlipper(), true);
  assert.equal(n.throwSlipper(), false, 'one slipper at a time');
  run(n, MAKCIK.flight + 0.1);
  assert.equal(n.makcik.phase, 'fleeing');
  waitFor(n, () => n.slots.some((c) => c?.id === id && c.phase === 'waiting'));
  waitFor(n, () => !n.makcik);
  assert.equal(n.throwSlipper(), false, 'nobody to throw at');
});

test('later in the game she takes more slippers', () => {
  const n = visit(6);
  for (let i = 0; i < 3; i++) {
    assert.equal(n.makcik.phase, 'blocking');
    assert.ok(n.throwSlipper());
    run(n, 0.6);
  }
  assert.equal(n.makcik.phase, 'fleeing');
});

test('customers stuck behind her eventually give up, and the night still ends', () => {
  const n = visit();
  const missed = n.missed;
  run(n, 200);
  assert.ok(n.done);
  assert.ok(n.missed > missed);
});
