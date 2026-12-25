import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GENUS_SPLIT, gdist, nearestGenus, nameTaken, addSpecies, dropSpecies, nameSpecies, addGenus, dropGenus } from '../src/registry.js';
import { randomGenome, finalizeGenome, mutateLike } from '../src/genome.js';
import { pack, unpack } from '../src/worlds.js';
import { prng } from '../src/names.js';

// the searches as plain walks over everything on record: what the indexes must answer
const plain = {
  taken: (reg, name) => { for (const sp of reg.values()) if (sp.name === name) return true; return false; },
  nearest(genera, g) {
    let best = null, bd = GENUS_SPLIT;
    for (const gen of genera.values()) {
      if (!gen.founder) continue;
      const d = gdist(g, gen.founder);
      if (d < bd) { bd = d; best = gen.name; }
    }
    return best;
  },
};

test('names and nearest genera as a walk over the record finds them, however it changes', () => {
  let found = 0, none = 0, ties = 0, takenNames = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const r = prng(seed), at = (n) => Math.floor(r() * n), pick = (m) => [...m.values()][at(m.size)];
    let reg = new Map(), genera = new Map(), serial = 0;
    const check = (g) => {
      const best = nearestGenus(genera, g);
      assert.equal(best, plain.nearest(genera, g));
      if (best) { found++; const d = gdist(g, genera.get(best).founder); if ([...genera.values()].filter((x) => x.founder && gdist(g, x.founder) === d).length > 1) ties++; } else none++;
      return best;
    };
    // (few names, so that they meet often)
    const name = (genus) => {
      let s = `${genus} ${at(12)}`;
      for (let n = 2, base = s; ; n++) {
        const t = nameTaken(reg, s);
        assert.equal(t, plain.taken(reg, s));
        if (!t) return s;
        takenNames++;
        s = `${base} ${n}`;
      }
    };
    for (let i = 0; i < 2500; i++) {
      const what = r();
      if (what < 0.8 || reg.size < 5) {
        // a newcomer: a child of one on record, now and then an exact copy (founders alike: ties), or from nothing
        const from = reg.size && r() < 0.95 ? pick(reg).genome : null;
        const g = !from ? finalizeGenome(randomGenome(r)) : r() < 0.1 ? structuredClone(from) : mutateLike(mutateLike(from, r), r);
        g.serial = ++serial;
        let genus = check(g);
        if (!genus || r() < 0.1) addGenus(genera, { name: (genus = `G${serial}`), founder: g });
        addSpecies(reg, { serial, name: name(genus), genus, genome: g });
      } else if (what < 0.9) {
        dropSpecies(reg, pick(reg).serial);
      } else if (what < 0.97) {
        // the viewer's name: another's, one of their own (two may be alike), or its own again
        const sp = pick(reg);
        sp.binomial ??= sp.name;
        nameSpecies(reg, sp, [pick(reg).name, `Mine ${at(3)}`, sp.binomial, sp.name][at(4)]);
      } else if (what < 0.985) {
        // pruned: most species, then the genera none is left of
        for (const [s] of reg) if (r() < 0.6) dropSpecies(reg, s);
        const used = new Set([...reg.values()].map((sp) => sp.genus));
        for (const k of genera.keys()) if (!used.has(k)) dropGenus(genera, k);
      } else if (what < 0.998) {
        // saved and loaded, some founders' genomes left out as a save does
        ({ reg, genera } = unpack(pack({ reg, genera: new Map([...genera].map(([k, x]) => [k, r() < 0.8 ? x : { ...x, founder: null }])) })));
      } else {
        reg = new Map(); genera = new Map(); // a new world
      }
      if (reg.size) {
        const n = pick(reg).name;
        assert.ok(nameTaken(reg, n));
        assert.equal(nameTaken(reg, `Mine ${i % 3}`), plain.taken(reg, `Mine ${i % 3}`));
        check(mutateLike(pick(reg).genome, r));
      }
    }
  }
  // (each case met often)
  for (const n of [found, none, ties, takenNames]) assert.ok(n > 50, `${[found, none, ties, takenNames]}`);
});

test('a name is free again once no species has it', () => {
  const reg = new Map(), sp = (serial, name) => ({ serial, name });
  for (const s of [sp(1, 'A a'), sp(2, 'A b'), sp(3, 'A c')]) addSpecies(reg, s);
  nameSpecies(reg, reg.get(2), 'A a');
  assert.ok(!nameTaken(reg, 'A b'));
  dropSpecies(reg, 1);
  assert.ok(nameTaken(reg, 'A a'), 'the other still has it');
  dropSpecies(reg, 2);
  assert.ok(!nameTaken(reg, 'A a'));
  dropSpecies(reg, 2);
  assert.ok(nameTaken(reg, 'A c'));
  assert.equal(reg.size, 1);
});

test('the page changes its species and genera only through registry.js, which keeps the indexes', () => {
  const dir = new URL('../src/', import.meta.url), files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js') && f !== 'registry.js');
  for (const f of files) {
    const s = fs.readFileSync(new URL(f.replaceAll('\\', '/'), dir), 'utf8');
    const m = s.match(/life\.(reg|genera)\.(set|delete|clear)\(|\bsp\.name = /);
    assert.equal(m, null, `${f}: ${m?.[0]}`);
  }
});
