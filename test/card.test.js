import test from 'node:test';
import assert from 'node:assert/strict';
import { cardData, CARD_W, CARD_H } from '../src/card.js';
import { archetypeGenome, finalizeGenome } from '../src/genome.js';
import { DEFAULT_K } from '../src/shaders.js';

const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
const sp = (serial, type, extra = {}) => {
  const g = finalizeGenome(archetypeGenome(type, rng(serial)));
  g.serial = serial;
  return { serial, genome: g, name: `Thax ${type}`, genus: 'Thax', pop: 400, peak: 900, alive: true, established: true, born: 60, ancestor: null, founder: false, ...extra };
};

test('a card is shaped like a playing card, taller than it is wide', () => {
  assert.ok(CARD_W / CARD_H > 0.6 && CARD_W / CARD_H < 0.66);
});

test('a card says how a species lives, where it came from and what the chronicler said', () => {
  const a = sp(30, 'grazer', { founder: true }), b = sp(31, 'grazer', { ancestor: 30 }), c = sp(40, 'hunter', { ancestor: 31, name: 'Little Wanderer', binomial: 'Thax hunter', given: true });
  const reg = new Map([[30, a], [31, b], [40, c]]);
  const d = cardData(c, { reg, K: { ...DEFAULT_K, heat: 1 }, story: { text: 'It was hunted down.' }, simTime: 3600, founders: 24 });
  assert.equal(d.name, 'Little Wanderer');
  assert.equal(d.binomial, 'Thax hunter');
  assert.ok(d.given);
  assert.deepEqual(d.lineage, ['Thax grazer', 'Thax grazer']);
  assert.equal(d.story, 'It was hunted down.');
  assert.deepEqual(d.body.map(([k]) => k), ['SPEED', 'SIZE', 'LIFESPAN', 'DIVISION']);
  for (const [, v] of [...d.body, ...d.diet]) assert.ok(v >= 0 && v <= 1, 'gauges are shares of their range');
  assert.ok(Math.abs(d.diet.reduce((a, [, v]) => a + v, 0) - 1) < 1e-6, 'what it lives on adds up');
  assert.ok(d.water && d.water.tol > 0);
  assert.equal(d.tags.length, 3);
  assert.deepEqual(d.stats.map(([k]) => k), ['PEAK', 'AGE', 'AROSE']);
  assert.equal(d.stats[0][1], '900');
  // its numbers from the census history, ending at its count now
  const history = [0, 600, 1200, 1800, 2400, 3000].map((t, i) => ({ t, sp: [[40, 100 * i], [30, 5]] }));
  const h = cardData(c, { reg, K: DEFAULT_K, history, simTime: 3600 });
  assert.deepEqual(h.series.v, [100, 200, 300, 400, 500, 400]); // from its birth (60 s)
  assert.equal(h.series.t.at(-1), 3600);
  const gone = cardData({ ...a, alive: false, extinct: 600 }, { reg, K: DEFAULT_K, founders: 24 });
  assert.deepEqual(gone.stats[2], ['EXTINCT AT', '10:00']);
  assert.match(gone.origin, /sparked from silt/);
});

// The dialog with a stand-in page: each element a plain object that keeps its listeners.
function dialogPage() {
  const els = new Map(), listeners = new Map();
  const el = (id) => {
    if (!els.has(id)) els.set(id, {
      id, hidden: id === 'card', dataset: {}, textContent: '', innerHTML: '', value: '', placeholder: '',
      addEventListener: (type, fn) => listeners.set(`${id}:${type}`, fn),
      removeAttribute(k) { delete this[k]; }, contains: () => false, focus() { globalThis.document.activeElement = this; }, closest: () => null,
    });
    return els.get(id);
  };
  globalThis.document = { getElementById: el, activeElement: null, body: el('body') };
  return { el, click: (id) => listeners.get(`${id}:click`)() };
}

test("removing a card from another world closes its dialog without touching what it showed", async (t) => {
  const was = globalThis.document;
  t.after(() => { globalThis.document = was; });
  const { createCards } = await import('../src/card.js');
  const page = dialogPage(), removed = [];
  const asked = [];
  const cards = createCards({
    life: () => ({ reg: new Map() }), world: () => 'here',
    saved: () => null, remove: async (card) => { removed.push(card.id); }, picture: async () => new Blob([]),
    inspectable: (x) => { asked.push(x); if (x == null) throw new TypeError('inspectable(null)'); return null; },
  });
  const genome = sp(7, 'grazer').genome;
  cards.openSaved({ id: 'c1', name: 'Thax grazer', world: 'there', home: 0, genome });
  assert.equal(page.el('card').hidden, false);
  await page.click('card-remove'); // a saved card's Remove: closed at once, then out of the cabinet
  assert.deepEqual(removed, ['c1']);
  assert.equal(page.el('card').hidden, true);
  assert.ok(!asked.includes(null), 'nothing asked about a card once the dialog closed');
});

test("a cabinet card shows its own picture, read as it opens", async (t) => {
  const was = globalThis.document, url = URL.createObjectURL;
  t.after(() => { globalThis.document = was; URL.createObjectURL = url; });
  URL.createObjectURL = (b) => b.name;
  const { createCards } = await import('../src/card.js');
  const page = dialogPage(), reads = {}, img = page.el('card-img');
  const cards = createCards({ life: () => ({ reg: new Map() }), world: () => 'here', saved: () => null, inspectable: () => null,
    picture: (card) => new Promise((res, rej) => { reads[card.id] = { res: () => res({ name: card.id }), rej }; }) });
  const open = (id) => cards.openSaved({ id, name: id, world: 'there', home: 0, genome: sp(7, 'grazer').genome });
  const settle = () => new Promise((r) => setTimeout(r, 0));
  open('c1'); open('c2');
  reads.c2.res(); await settle();
  assert.equal(img.src, 'c2');
  reads.c1.res(); await settle();
  assert.equal(img.src, 'c2', 'a slower read of the card before does not take its place');
  open('c3');
  assert.equal(img.src, undefined, 'nor is it shown under the next name');
  reads.c3.rej(new Error('unreadable')); await settle();
  assert.equal(img.src, undefined);
});
