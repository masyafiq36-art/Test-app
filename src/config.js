// Every tuning value lives here. Money is in sen (RM1 = 100) to avoid rounding errors.

export const ITEMS = {
  satay: { name: 'Satay', cost: 200, price: 500, cook: 5.0, heat: true, weight: 1.0 },
  apam: { name: 'Apam balik', cost: 100, price: 300, cook: 3.4, heat: true, weight: 1.0 },
  sirap: { name: 'Sirap', cost: 50, price: 200, cook: 1.6, weight: 0.9 },
};
export const ITEM_IDS = Object.keys(ITEMS);

export const START = { cash: 3000, stock: 6, rep: 40 };

export const NIGHT = {
  seconds: 75,
  slots: 3, // customers that fit at the counter
  trayMax: 3, // spaces per dish, shared by food cooking and food ready
  walkIn: 1.6, // seconds from the lane to the counter
  leave: 1.3,
  patience: 17,
  minPatience: 10,
  patienceDropPerDay: 0.7,
  arrivalGap: 4.3,
  minArrivalGap: 1.9,
  doubleOrderFromDay: 2,
  doubleOrderChance: 0.35,
};

export const REP = { served: 1, happy: 1, missed: -4, tooPricey: -0.5, soldOut: -1 };
export const TIP = 50; // for serving while the customer is still happy
export const HAPPY_ABOVE = 0.55; // share of patience left

export const PRICE_STEP = 50;
export const MAX_STOCK = 40;

export const rentFor = (day) => Math.min(1200 + (day - 1) * 300, 4500);

/** Cooking time multiplier for heated dishes at each stove level. */
export const stoveTime = (level) => 1 - level * 0.2;

export const UPGRADES = {
  burner: {
    name: 'Hotter stove',
    levels: [6000, 14000],
    describe: (lv) => `Food cooks ${lv * 20}% faster`,
  },
  lights: {
    name: 'Brighter lights',
    levels: [5000, 12000],
    describe: () => 'Draws more customers',
  },
};

/** Makcik Bawang stops to gossip at the counter and nobody can get past until a slipper lands. */
export const MAKCIK = {
  firstAfter: 24, // seconds into the night
  gap: [17, 27], // seconds between visits
  lastCall: 12, // no new visit with less time than this left
  walkIn: 1.8,
  gate: 0.4, // how far along their walk customers are stopped
  flight: 0.42, // slipper in the air
  flee: 1.7,
  clearAfter: 0.45, // seconds into her escape when the way is open again
  hits: (day) => (day < 3 ? 1 : day < 6 ? 2 : 3),
};
