// All HTML interface. Reads game state, reports taps through the `on` callbacks.
import { ITEMS, ITEM_IDS, NIGHT, UPGRADES, rentFor } from '../config.js';
import { acceptance, canUpgrade, totalStock, upgradeCost } from '../game/economy.js';
import { icons } from './icons.js';

const $ = (id) => document.getElementById(id);
export const rm = (sen) => `${sen < 0 ? '−' : ''}RM${(Math.abs(sen) / 100).toFixed(2)}`;
const stars = (rep) => (1 + (rep / 100) * 4).toFixed(1);

export class UI {
  constructor(on) {
    this.on = on;
    this.screen = $('screen');
    this.buildBar();
    this.buildOrders();
    $('btn-pause').addEventListener('click', on.pause);
    this.screen.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (b && !b.disabled) on[b.dataset.do](b.dataset.id, Number(b.dataset.n), b);
    });
    this.holdToRepeat();
  }

  /** Holding + or − keeps going, so buying ten of something isn't ten taps. */
  holdToRepeat() {
    let timer = 0;
    const stop = () => clearTimeout(timer);
    this.screen.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.step [data-do]');
      if (!b || b.disabled) return;
      const { do: act, id, n } = b.dataset;
      const again = () => {
        this.on[act](id, Number(n));
        timer = setTimeout(again, 90);
      };
      stop();
      timer = setTimeout(again, 380);
      // Each change redraws the buttons, and iPhones report the release only to the
      // button first touched, even once it is gone. So listen there too.
      for (const type of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) b.addEventListener(type, stop);
    });
    for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, stop);
  }

  buildBar() {
    this.tiles = {};
    for (const id of ITEM_IDS) {
      const b = document.createElement('button');
      b.className = 'tile';
      b.innerHTML = `<span class="pic">${icons[id]}</span><b>${ITEMS[id].name}</b>
        <span class="pips">${'<i></i>'.repeat(NIGHT.trayMax)}</span><small></small>`;
      // pointerdown feels instant; click still covers keyboards and switch control.
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.on.cook(id); });
      b.addEventListener('click', (e) => { if (e.detail === 0) this.on.cook(id); });
      $('bar').append(b);
      this.tiles[id] = { b, pips: [...b.querySelectorAll('.pips i')], left: b.querySelector('small'), key: '' };
    }
  }

  buildOrders() {
    this.cards = Array.from({ length: NIGHT.slots }, (_, slot) => {
      const b = document.createElement('button');
      b.className = 'order';
      b.hidden = true;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.on.serve(slot); });
      b.addEventListener('click', (e) => { if (e.detail === 0) this.on.serve(slot); });
      $('orders').append(b);
      return { b, key: '' };
    });
  }

  /** Called every frame during a night; only touches the DOM where something changed. */
  updateNight(night, state, anchors) {
    ITEM_IDS.forEach((id) => {
      const t = this.tiles[id];
      const jobs = night.jobs.filter((j) => j.item === id);
      const ready = night.ready[id];
      const key = `${ready}|${jobs.length}|${state.stock[id]}`;
      if (key !== t.key) {
        t.key = key;
        t.left.textContent = state.stock[id] ? `${state.stock[id]} left` : 'Sold out';
        t.b.classList.toggle('empty', !state.stock[id]);
        t.b.setAttribute('aria-label', `Cook ${ITEMS[id].name}. ${ready} ready, ${jobs.length} cooking, ${state.stock[id]} left`);
        t.pips.forEach((p, i) => {
          p.className = i < ready ? 'on' : i < ready + jobs.length ? 'busy' : '';
        });
      }
      jobs.forEach((j, i) => t.pips[ready + i]?.style.setProperty('--p', (j.t / j.dur).toFixed(3)));
    });

    this.cards.forEach((card, i) => {
      const c = night.slots[i];
      const show = c?.phase === 'waiting';
      if (card.b.hidden === show) card.b.hidden = !show;
      if (!show) {
        card.key = '';
        return;
      }
      const lines = c.order.map((l) => ({ ...l, can: !l.given && night.ready[l.item] > 0 }));
      const key = c.id + lines.map((l) => `${l.item}${l.given}${l.can}`).join();
      if (key !== card.key) {
        card.key = key;
        card.b.innerHTML = lines.map((l) => `<span class="${l.given ? 'given' : ''}">${icons[l.item]}${l.given ? icons.tick : ''}</span>`).join('') + '<i></i>';
        card.b.classList.toggle('can', lines.some((l) => l.can));
        card.b.setAttribute('aria-label', `Serve ${lines.map((l) => ITEMS[l.item].name).join(' and ')}`);
      }
      const share = c.patience / c.maxPatience;
      card.b.style.setProperty('--p', share.toFixed(3));
      card.b.classList.toggle('late', share < 0.35);
      card.b.style.transform = `translate(-50%, -100%) translate(${anchors[i].x.toFixed(1)}px, ${anchors[i].y.toFixed(1)}px)`;
    });

    const cash = rm(state.cash);
    if (cash !== this.cashText) $('hud-cash').textContent = this.cashText = cash;
    const s = Math.ceil(night.timeLeft);
    const time = s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Last call';
    if (time !== this.timeText) {
      $('hud-time').textContent = this.timeText = time;
      $('hud-fill').style.transform = `scaleX(${night.timeLeft / NIGHT.seconds})`;
      $('hud-clock').classList.toggle('late', s <= 10);
    }
  }

  setNightVisible(on) {
    $('hud').hidden = !on;
    document.body.classList.toggle('trading', on);
    if (!on) {
      this.cards.forEach((c) => { c.b.hidden = true; c.key = ''; });
      this.hint('');
      this.highlight(null);
    }
  }

  hint(text) {
    if (text === this.hintText) return;
    this.hintText = text;
    $('hint').hidden = !text;
    $('hint').textContent = text;
  }

  highlight(id) {
    for (const k of ITEM_IDS) this.tiles[k].b.classList.toggle('next', k === id);
  }

  refuse(id) {
    const { b } = this.tiles[id];
    b.classList.remove('no');
    void b.offsetWidth; // restart the shake
    b.classList.add('no');
  }

  float(text, x, y, kind = '') {
    const el = document.createElement('span');
    el.className = `float ${kind}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    $('floats').append(el);
    setTimeout(() => el.remove(), 1300);
  }

  /** Short message in the middle of the lane. Repeats replace each other. */
  note(text) {
    this.lastNote?.remove();
    this.float(text, $('stage').clientWidth / 2, $('stage').clientHeight * 0.26, 'note');
    this.lastNote = $('floats').lastElementChild;
  }

  fps(value) {
    $('fps').hidden = value === null;
    if (value !== null) $('fps').textContent = value;
  }

  show(html, kind) {
    this.screen.className = kind;
    this.screen.innerHTML = html;
    this.screen.scrollTop = 0;
  }

  hide() {
    this.screen.className = '';
    this.screen.innerHTML = '';
  }

  title(saved) {
    this.show(`
      <h1><span>Pasar</span><span>Malam</span></h1>
      <div class="foot">
        ${saved ? `<button class="go" data-do="resume">Continue day ${saved.day}</button>
          <button class="plain" data-do="fresh">New game</button>`
        : '<button class="go" data-do="fresh">Open your stall</button>'}
        <p>Cook fast, price well, pay the rent.</p>
      </div>`, 'title');
  }

  prep(state) {
    const scroll = this.screen.scrollTop;
    const focus = this.screen.contains(document.activeElement) ? document.activeElement.dataset : null;
    const item = (id) => {
      const it = ITEMS[id];
      const a = acceptance(state, id);
      const [word, tone] = a >= 0.95 ? ['Everyone will buy', 'good'] : a >= 0.65 ? ['Most will buy', 'good'] : a >= 0.3 ? ['Some will buy', 'fair'] : ['Too pricey', 'bad'];
      const step = (label, value, act, n, minusOff, plusOff) => `
        <div class="step"><button data-do="${act}" data-id="${id}" data-n="${-n}" ${minusOff ? 'disabled' : ''} aria-label="Less ${label} of ${it.name}">−</button>
        <span><b>${value}</b><small>${label}</small></span>
        <button data-do="${act}" data-id="${id}" data-n="${n}" ${plusOff ? 'disabled' : ''} aria-label="More ${label} of ${it.name}">+</button></div>`;
      return `<section class="card">
        <div class="head">${icons[id]}<h3>${it.name}<small>${rm(it.cost)} each to buy</small></h3><span class="${tone}">${word}</span></div>
        <div class="pair">
          ${step('in stock', state.stock[id], 'stock', 1, !state.bought[id], state.cash < it.cost)}
          ${step('price', rm(state.prices[id]), 'price', 1, state.prices[id] <= it.cost, state.prices[id] >= it.price * 2)}
        </div></section>`;
    };
    const upgrade = (id) => {
      const cost = upgradeCost(state, id);
      const up = UPGRADES[id];
      const lv = state.upgrades[id];
      return `<button class="up" data-do="upgrade" data-id="${id}" ${canUpgrade(state, id) ? '' : 'disabled'}>
        <b>${up.name}</b><small>${cost === null ? 'Fully upgraded' : up.describe(lv + 1)}</small><em>${cost === null ? 'Max' : rm(cost)}</em></button>`;
    };
    const rent = rentFor(state.day);
    this.show(`
      <header class="top"><div><h2>Day ${state.day}</h2><p>${icons.star}${stars(state.rep)} reputation</p></div>
        <div class="money"><b>${rm(state.cash)}</b><small>Rent tonight ${rm(rent)}</small></div></header>
      ${ITEM_IDS.map(item).join('')}
      <div class="ups">${Object.keys(UPGRADES).map(upgrade).join('')}</div>
      <div class="dock"><button class="go" data-do="open" ${totalStock(state) ? '' : 'disabled'}>${totalStock(state) ? 'Open for the night' : 'Buy some stock first'}</button></div>`, 'sheet');
    this.screen.scrollTop = scroll;
    if (focus?.id) this.screen.querySelector(`[data-do="${focus.do}"][data-id="${focus.id}"]${focus.n ? `[data-n="${focus.n}"]` : ''}`)?.focus({ preventScroll: true });
  }

  summary(r, state) {
    const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    const lost = [
      r.missed && `${r.missed} gave up waiting`,
      r.pricey && `${r.pricey} found it too pricey`,
      r.soldOut && `${r.soldOut} came after you sold out`,
    ].filter(Boolean);
    this.show(`<div class="receipt">
      <h2>${r.bankrupt ? 'Out of business' : `Day ${r.day} takings`}</h2>
      ${r.bankrupt ? `<p>You couldn’t keep the stall going past day ${r.day}.</p>` : ''}
      <dl>${row('Sales', rm(r.sales))}${row('Tips', rm(r.tips))}${row('Ingredients used', rm(-r.stockCost))}${row('Rent', rm(-r.rent))}</dl>
      <div class="total ${r.profit < 0 ? 'loss' : ''}"><span>${r.profit < 0 ? 'Loss' : 'Profit'}</span><b>${rm(Math.abs(r.profit))}</b></div>
      ${r.isBest ? '<p class="best">Your best night yet</p>' : ''}
      <p><b>${r.served}</b> served${lost.length ? `, ${lost.join(', ')}` : ', nobody left unhappy'}.</p>
      ${r.bankrupt ? '' : `<p>Cash in hand ${rm(state.cash)}</p>`}
      <button class="go" data-do="${r.bankrupt ? 'fresh' : 'next'}">${r.bankrupt ? 'Start again' : `Plan day ${state.day}`}</button>
    </div>`, 'over');
  }

  paused(settings) {
    const toggle = (id, label) => `<button class="switch" role="switch" aria-checked="${settings[id]}" data-do="toggle" data-id="${id}"><span>${label}</span><i></i></button>`;
    this.show(`<div class="receipt">
      <h2>Paused</h2>
      ${toggle('sound', 'Sound')}${toggle('fps', 'Show frame rate')}
      <button class="go" data-do="unpause">Keep selling</button>
      <button class="plain" data-do="closeEarly">Close the stall early</button>
      <button class="plain" data-do="restart">Restart from day 1</button>
    </div>`, 'over');
  }
}
