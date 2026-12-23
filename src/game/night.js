// One night of trading. Advances with update(dt) and reports what happened as events,
// so rendering, sound and UI can react without the rules knowing about them.
import { ITEMS, ITEM_IDS, NIGHT, REP, TIP, HAPPY_ABOVE, stoveTime } from '../config.js';
import { willingToPay } from './economy.js';

const zero = () => Object.fromEntries(ITEM_IDS.map((id) => [id, 0]));

export class Night {
  constructor(state, rng = Math.random) {
    this.state = state;
    this.rng = rng;
    this.timeLeft = NIGHT.seconds;
    this.jobs = []; // { item, spot, t, dur }
    this.ready = zero();
    this.used = zero();
    this.slots = Array(NIGHT.slots).fill(null);
    this.nextArrival = 0.6;
    this.nextId = 1;
    this.sales = this.tips = this.served = this.missed = this.pricey = this.soldOut = 0;
    this.done = false;
    this.events = [];
  }

  get arrivalGap() {
    const { rep, day, upgrades } = this.state;
    const pull = 0.8 + rep / 200 + upgrades.lights * 0.22 + Math.min(day - 1, 8) * 0.04;
    return Math.max(NIGHT.minArrivalGap, NIGHT.arrivalGap / pull);
  }

  cookingCount(item) {
    return this.jobs.filter((j) => j.item === item).length;
  }

  available(item) {
    return this.state.stock[item] + this.ready[item] + this.cookingCount(item);
  }

  /** Returns 'ok', or why it could not start: 'closed' | 'empty' | 'full'. */
  cook(item) {
    if (this.done) return 'closed';
    if (this.state.stock[item] < 1) return 'empty';
    if (this.ready[item] + this.cookingCount(item) >= NIGHT.trayMax) return 'full';
    this.state.stock[item] -= 1;
    this.used[item] += 1;
    const { cook, heat } = ITEMS[item];
    const taken = this.jobs.filter((j) => j.item === item).map((j) => j.spot);
    const spot = [...Array(NIGHT.trayMax).keys()].find((i) => !taken.includes(i));
    this.jobs.push({ item, spot, t: 0, dur: cook * (heat ? stoveTime(this.state.upgrades.burner) : 1) });
    this.emit('cook', { item });
    return 'ok';
  }

  /** Hand over whatever is ready for this customer. Returns 'none' | 'part' | 'done'. */
  serve(slot) {
    const c = this.slots[slot];
    if (!c || c.phase !== 'waiting') return 'none';
    let gave = 0;
    for (const line of c.order) {
      if (!line.given && this.ready[line.item] > 0) {
        this.ready[line.item] -= 1;
        line.given = true;
        gave += 1;
      }
    }
    if (!gave) return 'none';
    if (c.order.some((l) => !l.given)) {
      this.emit('part', { slot });
      return 'part';
    }
    const happy = c.patience / c.maxPatience > HAPPY_ABOVE;
    const paid = c.order.reduce((sum, l) => sum + l.price, 0);
    const tip = happy ? TIP : 0;
    this.sales += paid;
    this.tips += tip;
    this.state.cash += paid + tip;
    this.served += 1;
    this.addRep(REP.served + (happy ? REP.happy : 0));
    this.leave(c, 'happy');
    this.emit('sold', { slot, amount: paid + tip, tip });
    return 'done';
  }

  /** Stop letting customers in; those at the counter can still be served. */
  closeEarly() {
    this.timeLeft = 0;
  }

  update(dt) {
    if (this.done) return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    for (const job of [...this.jobs]) {
      job.t += dt;
      if (job.t >= job.dur) {
        this.jobs.splice(this.jobs.indexOf(job), 1);
        this.ready[job.item] += 1;
        this.emit('ready', { item: job.item });
      }
    }

    this.slots.forEach((c, slot) => {
      if (!c) return;
      c.t += dt;
      if (c.phase === 'arriving' && c.t >= NIGHT.walkIn) {
        c.phase = 'waiting';
        c.t = 0;
        this.emit('order', { slot });
      } else if (c.phase === 'waiting') {
        c.patience -= dt;
        if (c.patience <= 0) {
          this.missed += 1;
          this.addRep(REP.missed);
          this.leave(c, 'angry');
          this.emit('missed', { slot });
        }
      } else if (c.phase === 'leaving' && c.t >= NIGHT.leave) {
        this.slots[slot] = null;
      }
    });

    if (this.timeLeft > 0) {
      this.nextArrival -= dt;
      if (this.nextArrival <= 0) {
        this.nextArrival = this.arrivalGap * (0.75 + this.rng() * 0.5);
        this.arrive();
      }
    } else if (this.slots.every((c) => !c)) {
      this.done = true;
      this.emit('closed');
    }
  }

  arrive() {
    const free = this.slots.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
    if (!free.length) return;

    // Stock promised to customers already waiting is not available to a new one.
    const left = {};
    for (const id of ITEM_IDS) {
      const promised = this.slots.reduce(
        (n, c) => n + (c ? c.order.filter((l) => l.item === id && !l.given && c.phase !== 'leaving').length : 0), 0);
      left[id] = this.available(id) - promised;
    }

    const first = this.pick(ITEM_IDS);
    const choice = left[first] > 0 ? first : this.pick(ITEM_IDS.filter((id) => left[id] > 0));
    if (!choice) {
      this.soldOut += 1;
      this.addRep(REP.soldOut);
      this.emit('soldOut', { item: first });
      return;
    }
    if (!this.accepts(choice)) {
      this.pricey += 1;
      this.addRep(REP.tooPricey);
      this.emit('pricey', { item: choice });
      return;
    }

    const items = [choice];
    if (this.state.day >= NIGHT.doubleOrderFromDay && this.rng() < NIGHT.doubleOrderChance) {
      const extra = this.pick(ITEM_IDS.filter((id) => id !== choice && left[id] > 0));
      if (extra && this.accepts(extra)) items.push(extra);
    }

    const slot = free[Math.floor(this.rng() * free.length)];
    const base = Math.max(NIGHT.minPatience, NIGHT.patience - (this.state.day - 1) * NIGHT.patienceDropPerDay);
    const patience = base + (items.length - 1) * 4;
    this.slots[slot] = {
      id: this.nextId++,
      order: items.map((item) => ({ item, price: this.state.prices[item], given: false })),
      phase: 'arriving', t: 0, patience, maxPatience: patience, mood: null,
    };
    this.emit('arrive', { slot });
  }

  accepts(item) {
    return this.state.prices[item] <= willingToPay(item, this.state.rep, this.rng());
  }

  pick(ids) {
    let roll = this.rng() * ids.reduce((sum, id) => sum + ITEMS[id].weight, 0);
    for (const id of ids) {
      roll -= ITEMS[id].weight;
      if (roll <= 0) return id;
    }
    return ids[ids.length - 1];
  }

  leave(c, mood) {
    c.phase = 'leaving';
    c.mood = mood;
    c.t = 0;
  }

  addRep(n) {
    this.state.rep = Math.max(0, Math.min(100, this.state.rep + n));
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  takeEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
