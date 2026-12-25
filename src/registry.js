// The species registry's records (life.reg, serial -> species) and genera (life.genera, name -> genus), and what a
// newcomer is looked up by as it joins them (register in main.js): the names on record, and the genus nearest its
// genome. Pure. At fast speeds a census brings hundreds of newcomers to a record of thousands, so neither is searched
// in full. Species and genera are added, let go and renamed only by the functions here, which keep the two indexes
// with them (test/registry.test.js looks for any other way); an index belongs to its Map (a new world's or a loaded
// one's Maps start their own, the old go with theirs), is in no save, and is made again should the Map's size differ.

// How far a genome has drifted from its genus's founder: signatures, diet, light, swimming and adhesion. Not
// hue: colour drifts on its own and is only a look (counted, it alone tipped a fifth of the splits). Past
// GENUS_SPLIT a child founds a genus of its own; 0.5 with hue split a third of children off, 0.7 without about
// a seventh, so most of a line keeps its genus (tools/names/dump.mjs).
export const GENUS_SPLIT = 0.7;
export function gdist(a, b) {
  let s = 0;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) s += (a.roles[r].surf[i] - b.roles[r].surf[i]) ** 2 + (a.roles[r].rec[i] - b.roles[r].rec[i]) ** 2;
  let d = Math.sqrt(s / 48);
  d += 0.5 * (Math.abs(a.dGlint - b.dGlint) + Math.abs(a.dHusk - b.dHusk) + Math.abs(a.dFlesh - b.dFlesh));
  return d + 0.4 * Math.abs(a.photo - b.photo) + 0.15 * Math.abs(a.swim - b.swim) + 0.3 * Math.abs((a.adhesion || 0) - (b.adhesion || 0));
}

// ── names ────────────────────────────────────────────────────────────────────
const nameIndex = new WeakMap(); // species Map -> { size, count: name -> how many species have it }
function namesOf(reg) {
  let x = nameIndex.get(reg);
  if (!x || x.size !== reg.size) {
    nameIndex.set(reg, (x = { size: reg.size, count: new Map() }));
    for (const sp of reg.values()) more(x, sp.name);
  }
  return x;
}
const more = (x, name) => x.count.set(name, (x.count.get(name) || 0) + 1);
const less = (x, name) => { const n = x.count.get(name); if (n > 1) x.count.set(name, n - 1); else x.count.delete(name); };

/** Whether a species on record has this name (its own, or the viewer's). */
export const nameTaken = (reg, name) => namesOf(reg).count.has(name);
/** A species joining the record. */
export function addSpecies(reg, sp) {
  const x = namesOf(reg);
  reg.set(sp.serial, sp);
  more(x, sp.name);
  x.size++;
}
/** A species let go: its name is free again. */
export function dropSpecies(reg, serial) {
  const x = namesOf(reg), sp = reg.get(serial);
  if (!sp) return;
  reg.delete(serial);
  less(x, sp.name);
  x.size--;
}
/** A species on record given another name. */
export function nameSpecies(reg, sp, name) {
  const x = namesOf(reg);
  less(x, sp.name);
  sp.name = name;
  more(x, name);
}

// ── genera ───────────────────────────────────────────────────────────────────
// The founders' genes that gdist compares, a row a genus in the Map's order: the six single genes, then each role's
// signatures. 32-bit floats: the rows only rule founders out, and gdist itself measures the few left.
const ROW = 54;
const founderIndex = new WeakMap(); // genera Map -> { size, n, rows, gens }
function writeRow(F, o, g) {
  F[o] = g.dGlint; F[o + 1] = g.dHusk; F[o + 2] = g.dFlesh; F[o + 3] = g.photo; F[o + 4] = g.swim; F[o + 5] = g.adhesion || 0;
  let k = o + 6;
  for (let r = 0; r < 3; r++) { const { surf, rec } = g.roles[r]; for (let i = 0; i < 8; i++) { F[k++] = surf[i]; F[k++] = rec[i]; } }
}
function pushFounder(x, gen) {
  if (!gen.founder) return; // (a saved world keeps only living genera's)
  if ((x.n + 1) * ROW > x.rows.length) { const rows = new Float32Array(x.rows.length * 2); rows.set(x.rows); x.rows = rows; }
  writeRow(x.rows, x.n * ROW, gen.founder);
  x.gens[x.n++] = gen;
}
function foundersOf(genera) {
  let x = founderIndex.get(genera);
  if (!x || x.size !== genera.size) {
    founderIndex.set(genera, (x = { size: genera.size, n: 0, rows: new Float32Array(ROW * (genera.size + 64)), gens: [] }));
    for (const gen of genera.values()) pushFounder(x, gen);
  }
  return x;
}
/** A genus founded: gen.name is not in `genera`. */
export function addGenus(genera, gen) {
  const x = foundersOf(genera);
  genera.set(gen.name, gen);
  pushFounder(x, gen);
  x.size++;
}
/** A genus let go (pruning, many at a time and seldom: the rows are made again when next searched). */
export function dropGenus(genera, name) {
  if (genera.delete(name)) founderIndex.delete(genera);
}

const Q = new Float32Array(ROW);
/** The name of the genus whose founder is nearest g by gdist, the first on record of equals, if within GENUS_SPLIT; else null. */
export function nearestGenus(genera, g) {
  const { n, rows: F, gens } = foundersOf(genera);
  let best = null, bd = GENUS_SPLIT;
  writeRow(Q, 0, g);
  for (let k = 0, o = 0; k < n; k++, o += ROW) {
    // given up on once surely no nearer than the best: by the single genes, then as the signatures add up. The slack
    // (1e-5) is far above what rounding can do to genes, all within a few units.
    const left = bd + 1e-5 - 0.5 * (Math.abs(Q[0] - F[o]) + Math.abs(Q[1] - F[o + 1]) + Math.abs(Q[2] - F[o + 2]))
      - 0.4 * Math.abs(Q[3] - F[o + 3]) - 0.15 * Math.abs(Q[4] - F[o + 4]) - 0.3 * Math.abs(Q[5] - F[o + 5]);
    if (left < 0) continue;
    const most = left * left * 48;
    let s = 0;
    for (let i = 6; i < ROW && !(s > most); i += 8) for (let j = i; j < i + 8; j++) { const e = Q[j] - F[o + j]; s += e * e; }
    if (s > most) continue;
    const d = gdist(g, gens[k].founder);
    if (d < bd) { bd = d; best = gens[k].name; }
  }
  return best;
}
