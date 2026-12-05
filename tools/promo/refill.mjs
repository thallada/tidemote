// A new edit from an old one, for a new library or a song whose sections changed length: the old EDL's cuts kept in
// order, slot by slot, each moved through a remap of the grid (--stretch FROM:TO:NEWTO stretches bars FROM..TO to end
// at NEWTO, every later cut and title shifted by the difference) and filled with the closest shot in the catalogue:
// the same slot kind (edlcore FAMILY), the most of the old shot's name in common (its kind, zoom, speed, event and
// stage, tempo: close_13_z1250 seeks another z1250 close-up), smooth, lively, not used twice, not from the world of
// the cut before. Each cut keeps the old shot as `was` (the editor shows it) so the slots can be refilled by eye.
// With the old edit's pictures cut by wasref.mjs (ROOT/ref/<from>/), each cut also gets `wasRef`, its poster and clip.
//   node tools/promo/refill.mjs --from v13-manual --to v14-refill [--stretch 32:40:48]
import fs from 'node:fs'; import path from 'node:path';
import { EDLS, readJson, catalog, times, cliArgs } from './paths.mjs';
import { spans, slotCat, slotFamily, autoIn, stepsOf, atOf } from './editor/edlcore.mjs';

const v = { from: 'v13-manual', to: 'v14-refill', stretch: '32:40:48', ...cliArgs() };
const old = readJson(path.join(EDLS, v.from + '.json')), lib = [...catalog().values()];
const [a, b, nb] = String(v.stretch || '0:0:0').split(':').map(Number);
const A = a * 16, B = b * 16, NB = nb * 16;
// the grid's remap, in steps: before the stretch unchanged, inside it scaled, after it shifted
const remap = (n) => (n < A ? n : n < B ? A + ((n - A) * (NB - A)) / (B - A) : n + (NB - B));
const at = (x) => (typeof x === 'number' && x === 0 ? 0 : atOf(+remap(stepsOf(x)).toFixed(3)));

// the words of a shot's name that say what it is: its kind, zoom, speed, trails, event and stage, tempo (not its index,
// its population or its stroke's frequency)
const words = (name) => new Set(name.split('_').filter((w) => !/^\d+$/.test(w) && !/^[rcf]\d/.test(w)));
const ratingsF = path.join(path.dirname(EDLS), 'ratings.json'), ratings = fs.existsSync(ratingsF) ? readJson(ratingsF) : {};
const usable = lib.filter((c) => !ratings[c.id]?.reject && !String(c.worldInfo?.build || '').startsWith('unmerged'));
const used = new Set();
const edl = { ...old, name: `${v.to}: ${v.from}'s slots on the ${v.stretch ? 'stretched ' : ''}track, refilled from the new library (refill.mjs)`, cuts: [] };
edl.titles = (old.titles || []).map((t) => ({ ...t, from: at(t.from), to: at(t.to) }));
if (old.end != null) edl.end = at(old.end);
const refF = path.join(path.dirname(EDLS), 'ref', v.from, 'index.json'), refs = new Map(fs.existsSync(refF) ? readJson(refF).map((r) => [r.i, r.ref]) : []);
old.cuts.forEach((c, i) => edl.cuts.push({ ...c, at: at(c.at), was: c.clip, wasAt: String(c.at), ...(refs.has(i) ? { wasRef: refs.get(i) } : {}), clip: null }));
const sp = spans({ ...edl, cuts: edl.cuts.map((c) => ({ ...c })) }, times());
let filled = 0;
edl.cuts.forEach((c, i) => {
  if (c.was === 'edit/clips/black' || String(c.was).endsWith('/black')) { c.clip = c.was; delete c.was; delete c.wasAt; delete c.wasRef; return; }
  const kind = c.cat || 'close', fam = slotFamily(kind), want = words(c.was.split('/').pop()), dur = sp[i].dur;
  const prevW = i > 0 ? usable.find((x) => x.id === edl.cuts[i - 1].clip)?.world : null;
  const score = (x) => {
    const w = words(x.name); let common = 0; for (const t of want) if (w.has(t)) common++;
    return common * 3 - fam.indexOf(slotCat(x)) * 2 + (ratings[x.id]?.stars || 0) * 2 - (x.world === prevW ? 2 : 0)
      + Math.min(2, (x.qc?.motion || 0) / 4) + Math.min(1.5, (x.qc?.sat || 0) / 15) - ((x.qc?.luma ?? 60) < 35 ? 2 : 0)
      - (x.qc?.smooth === false ? 3 : 0) - (x.frames / 60 < dur + 0.1 ? 4 : 0);
  };
  const cand = usable.filter((x) => !used.has(x.id) && (fam.includes(slotCat(x)) || fam.includes(x.cat))).sort((p, q) => score(q) - score(p));
  const x = cand[0];
  if (!x) { c.clip = c.was; return; }
  used.add(x.id); filled++;
  c.clip = x.id; c.in = autoIn(x, dur);
  // a dancer framed 2x as the editor frames one; a push-in on tracked panels kept for an interface shot; any other
  // reframe was made for the old shot's picture
  if (x.beat) { c.dance = 1; c.vcam = [{ t: 0, box: [480, 270, 960, 540] }]; }
  else { delete c.dance; if (!(x.ui && c.vcam?.every((k) => typeof k.box === 'string'))) delete c.vcam; }
});
fs.writeFileSync(path.join(EDLS, v.to + '.json'), JSON.stringify(edl, null, 1));
console.log(`${v.to}: ${edl.cuts.length} cuts, ${filled} refilled from ${usable.length} shots; titles ${edl.titles.map((t) => `${t.png} ${t.from}-${t.to}`).join(', ')}`);
