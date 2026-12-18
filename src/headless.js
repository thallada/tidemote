// Browser-compatible ecology runner; the caller owns the WebGPU device.
import { createClimate, seasonAt, abioRate } from './climate.js';
import { tideAt } from './flow.js';

// The water's temperature field against the background: mean, spread and extremes of the departure
// (degrees), and the shares of grid cells more than 2° warmer or 1° cooler than the background.
// (ice: the share of grid cells more than half frozen)
function fieldStats({ temp, ice }, tbg) {
  const n = temp.length;
  if (!n) return null;
  const d = Float32Array.from(temp, (t) => t - tbg).sort();
  let sum = 0, sq = 0, hot = 0, cold = 0, frozen = 0;
  for (const x of d) { sum += x; sq += x * x; if (x > 2) hot++; if (x < -1) cold++; }
  for (const x of ice) if (x > 0.5) frozen++;
  const mean = sum / n;
  return { mean, sd: Math.sqrt(Math.max(0, sq / n - mean * mean)), p99: d[Math.floor(0.99 * (n - 1))], max: d[n - 1], min: d[0], hotFrac: hot / n, coldFrac: cold / n, ice: frozen / n };
}

export async function runHeadless(device, config, { print, width = 640, height = 360, snapshot, tap } = {}) {
  const originalRandom = Math.random;
  const errors = [];
  const onError = (e) => errors.push(e.error.message);
  const checkErrors = () => {
    if (errors.length) throw new Error(`GPU error: ${errors.slice(0, 3).join('; ')}`);
  };
  device.addEventListener('uncapturederror', onError);
  try {
    let seed = config.seed >>> 0;
    const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    Math.random = rng; // Archetype initialization also uses Math.random.
    const E = await import('./engine.js');
    const { genomeSerial, readGenome, dietGuild: guildOfG, sheathOf, pierceOf, bondKindLike } = await import('./genome.js');
    const { communitySample, summarizeRun, packing, spatial } = await import('./ecostats.js');
    const { bodyCensus, morphMix } = await import('./bodies.js');
    let spatialPrev = null, spatialT = 0, latestSpatial = null;
    const { ENERGY_SLOTS, THERMAL_LEDGER, HEAT_BINS, HEAT_BIN } = await import('./shaders.js');
    const eng = await E.createEngine(device, 'rgba8unorm', { K: config.k, hasTimestamps: device.features.has('timestamp-query') });
    if (!(await eng.allocate(config.n))) throw new Error(`could not allocate ${config.n} particles`);
    const W = width, H = height;
    eng.resize(W, H);

    eng.seed(config.n, { aspect: W / H, rng });
    eng.censusEvery = 20;
    const climate = createClimate(eng, rng);
    const samples = [];
    const ledger = { births: 2, mutants: 3, starved: 5, oldAge: 6, kills: 7, extinctions: 8, grazes: 9, scavenges: 10, bites: 11 };
    let lastSample = -Infinity, lastPrint = -Infinity, prevG, prevD, prevE, prevT, latest, latestField = null, latestPacking = null;
    let minLivingFrac = null, collapses = 0, collapsed = false;
    let bodiesT = -Infinity, latestBodies = null;
    const established = new Set(), lost = new Set();
    const genomes = new Array(E.MAXK);
    eng.onCensus = (c) => {
      const pop = c.pop, t = c.simTime;
      const species = [];
      for (let s = E.FIRST_LIFE; s < E.MAXK; s++) if (pop[s]) {
        const serial = genomeSerial(c.genomeU32, s);
        let cached = genomes[s];
        if (!cached || cached.serial !== serial) genomes[s] = cached = { serial, genome: readGenome(c.genomeU32, c.genomeF32, s) };
        species.push({ pop: pop[s], genome: cached.genome });
      }
      const community = communitySample(species, eng.K.adhMin);
      const { living, diet } = community;
      const fraction = living / eng.count;
      eng.abio = abioRate(pop[0]);
      if (t > 60) {
        minLivingFrac = Math.min(minLivingFrac ?? 1, fraction);
        if (fraction < 0.02 && !collapsed) collapses++;
        collapsed = fraction < 0.02;
      }
      for (const key in diet) {
        if (diet[key] > 0.05) established.add(key);
        if (diet[key] === 0 && established.has(key)) lost.add(key);
      }
      // the living's preferred temperatures, population-weighted, and the share that make heat
      let n = 0, sum = 0, sq = 0, makers = 0, tol = 0;
      for (const { pop: p, genome: g } of species) { n += p; sum += p * g.topt; sq += p * g.topt * g.topt; tol += p * g.tol; if (g.thermo > 0.2) makers += p; }
      const toptMean = n ? sum / n : null;
      // phototaxis per guild, population-weighted: the mean gene (negative shuns light) and the share carrying it
      const photoTaxis = {};
      for (const { pop: p, genome: g } of species) {
        const a = (photoTaxis[guildOfG(g)] ??= { n: 0, mean: 0, share: 0 });
        a.n += p; a.mean += p * (g.phototaxis || 0); if (Math.abs(g.phototaxis || 0) > 0.05) a.share += p;
      }
      for (const a of Object.values(photoTaxis)) { a.mean /= a.n || 1; a.share /= a.n || 1; delete a.n; }
      // the jelly gene per guild, population-weighted: the share of producers living in jelly (in bodies: sheathOf and
      // bonded) and of eaters able to pierce it (docs/ecosystem.md, Jelly)
      const jelly = {};
      for (const { pop: p, genome: g } of species) {
        const a = (jelly[guildOfG(g)] ??= { n: 0, share: 0 });
        a.n += p; if (sheathOf(g) ? (g.adhesion || 0) > eng.K.adhMin : pierceOf(g)) a.share += p;
      }
      for (const a of Object.values(jelly)) { a.share /= a.n || 1; delete a.n; }
      // the bond kinds bodies are drawn with (bondKindLike, docs/look.md), population-weighted over bonded species: the
      // share of each of the eight
      const bonds = new Array(8).fill(0);
      let bondN = 0;
      for (const { pop: p, genome: g } of species) {
        if ((g.adhesion || 0) <= eng.K.adhMin) continue;
        bonds[bondKindLike(g, g, 0, 0, eng.K)] += p; bondN += p;
      }
      for (let k = 0; k < 8; k++) bonds[k] = bondN ? +(bonds[k] / bondN).toFixed(4) : 0;
      // scratch (tissue thread): living drawn as tissue (wall) and tight-ish (adhesion > 0.7, no tree): share of all living, and species of 5+
      const tis = { wall: 0, wallSp: 0, wallProd: 0, tight: 0, tightSp: 0, all: 0 };
      for (const { pop: p, genome: g } of species) {
        tis.all += p;
        const a = g.adhesion || 0; if (a <= eng.K.adhMin) continue;
        if (bondKindLike(g, g, 0, 0, eng.K) === 0) { tis.wall += p; if (p >= 5) tis.wallSp++; if (g.photo > 0.55) tis.wallProd += p; }
        if (a > 0.7 && !((g.grow?.[0] ?? 0) >= 0.5)) { tis.tight += p; if (p >= 5) tis.tightSp++; }
      }
      for (const k of ['wall', 'wallProd', 'tight']) tis[k] = tis.all ? +(tis[k] / tis.all).toFixed(4) : 0;
      latest = { t, silt: pop[0], glint: pop[1], husk: pop[2], stone: pop[3], framboid: pop[4], ...community,
        ambient: eng.ambient, season: eng.season,
        // the pool (docs/catastrophes.md): its water level (the dry share of the floor is 1 - level), rain, the event's phase
        pond: { level: eng.level, rain: eng.rain, sky: eng.sky, frost: eng.frost, phase: climate.phase ?? null },
        era: climate.name, photoTaxis, jelly, bonds, tis,
        thermal: { tbg: eng.tbg, temp: eng.temp, excursion: eng.excursion, toptMean, toptSD: n ? Math.sqrt(Math.max(0, sq / n - toptMean ** 2)) : null, makerShare: n ? makers / n : 0, tolMean: n ? tol / n : null } };
      if (t - lastSample >= config.sample - 1e-6 || c.frameNo === frames) record(c);
      if (t - lastPrint >= config.print - 1e-6) {
        print?.(`t=${t.toFixed(0)}s living=${living}/${eng.count} species=${community.species} effective=${latest.effSpecies.toFixed(2)} era="${climate.name}"`);
        lastPrint = t;
      }
    };
    function record(c) {
      const rates = {};
      for (const [key, i] of Object.entries(ledger)) rates[key] = prevG && c.simTime > prevT ? ((c.globals[i] - prevG[i]) >>> 0) * 60 / (c.simTime - prevT) : 0;
      const demography = {}, meals = {};
      const guilds = ['producer', 'grazer', 'predator', 'scavenger'];
      for (const [g, guild] of guilds.entries()) {
        demography[guild] = {};
        for (const [e, event] of ['births', 'starved', 'oldAge', 'eaten'].entries()) {
          const i = g * 4 + e;
          demography[guild][event] = prevD && c.simTime > prevT ? ((c.demography[i] - prevD[i]) >>> 0) * 60 / (c.simTime - prevT) : 0;
        }
        meals[guild] = {};
        for (const [v, victim] of guilds.entries()) {
          const i = 32 + g * 5 + v;
          meals[guild][victim] = prevD && c.simTime > prevT ? ((c.demography[i] - prevD[i]) >>> 0) * 60 / (c.simTime - prevT) : 0;
        }
      }
      // energy flows per guild per simulated minute (the ledger counts thousandths)
      const energy = {};
      for (const [g, guild] of guilds.entries()) {
        energy[guild] = {};
        for (const [k, slot] of ENERGY_SLOTS.entries()) {
          const i = g * 8 + k;
          energy[guild][slot] = prevE && c.simTime > prevT ? ((c.energy[i] - prevE[i]) >>> 0) / 1000 * 60 / (c.simTime - prevT) : 0;
        }
      }
      // what the living felt since the last sample (the ledger samples each cell once a second)
      const since = (i) => (prevE ? (c.energy[i] - prevE[i]) >>> 0 : 0);
      const hist = Array.from({ length: HEAT_BINS }, (_, b) => since(THERMAL_LEDGER.hist + b));
      const felt = hist.reduce((a, b) => a + b, 0);
      const quantile = (q) => { let acc = 0; for (let b = 0; b < HEAT_BINS; b++) { acc += hist[b]; if (acc >= q * felt) return (b + 0.5) * HEAT_BIN; } return null; };
      const scalded = {};
      for (const [g, guild] of guilds.entries()) scalded[guild] = prevD && c.simTime > prevT ? ((c.demography[20 + g] - prevD[20 + g]) >>> 0) * 60 / (c.simTime - prevT) : 0;
      const thermal = { ...latest.thermal, felt: felt ? { p10: quantile(0.1), p50: quantile(0.5), p90: quantile(0.9) } : null,
        torpidFrac: felt ? since(THERMAL_LEDGER.torpid) / felt : 0, makerFrac: felt ? since(THERMAL_LEDGER.makers) / felt : 0, scalded,
        framboids: c.pop[4],
        framboidsMade: prevE ? since(THERMAL_LEDGER.framboidsMade) * 60 / (c.simTime - prevT) : 0 };
      thermal.field = latestField;
      // the nutrient loop: husks made and eaten per simulated minute, litter lying now
      const perMin = (i) => (prevE && c.simTime > prevT ? since(i) * 60 / (c.simTime - prevT) : 0);
      const cycle = { litterMade: perMin(60), carcassMade: perMin(61), litterEaten: perMin(62),
        carcassEaten: perMin(63), litter: c.demography[60] ?? 0 };
      // each guild's cysts now (dormant, counted among the living above)
      const dormant = Object.fromEntries(guilds.map((g, gi) => [g, c.demography[gi < 3 ? 57 + gi : 58 + gi] ?? 0]));
      eng.readThermal().then((f) => { latestField = fieldStats(f, eng.tbg); }).catch(() => {});
      // how tightly the living sit (by drawn size), read now for the next sample
      const pk = latestPacking;
      eng.readParticles().then((p) => {
        latestPacking = packing(p, eng.count, eng.grid, (k) => genomes[k]?.genome.size ?? 1, E.FIRST_LIFE);
        // arrangement and movement per guild (ecostats spatial), movement since the last readout
        const t = eng.simTime, gOf = (k) => (genomes[k] ? guildOfG(genomes[k].genome) : 'unknown');
        if (spatialPrev && t - spatialT < 60) return;   // roam: over a simulated minute
        const lightOf = (x, y) => tideAt(x, y, eng.grid[0], eng.grid[1], t, eng.tide, eng.tidePh);
        const r = spatial(p, eng.count, eng.grid, gOf, E.FIRST_LIFE, spatialPrev, Math.max(1e-6, (t - spatialT) / 60), lightOf);
        latestSpatial = spatialPrev ? r.stat : null; spatialPrev = r.pos; spatialT = t;
      }).catch(() => {});
      // the body-type mix (src/bodies.js: single cells, clumps, mats, chains, filaments, branched trees), once a simulated minute
      if (c.simTime - bodiesT >= 60) {
        bodiesT = c.simTime;
        eng.readBodies().then((st) => { latestBodies = morphMix(bodyCensus(st.cpu, st.gpu, eng.K)); }).catch(() => {});
      }
      samples.push({ ...latest, thermal, rates, demography, meals, energy, cycle, dormant, packing: pk, spatial: latestSpatial, bodies: latestBodies });
      prevG = Array.from(c.globals); prevD = Array.from(c.demography); prevE = Array.from(c.energy); prevT = lastSample = c.simTime;
    }
    // config.step: each step covers step/60 s (coarse steps), so fewer steps fill the minutes
    const step = config.step || 1, dt = step / 60, perMinute = Math.round(3600 / step);
    const frames = Math.max(1, Math.round(config.minutes * perMinute)), t0 = Date.now();
    // config.profile: every simulated minute, time 30 steps pass by pass (in place of 30 frames)
    const profile = [];
    let prof = null;
    for (let f = 0; f < frames; f++) {
      if (config.profile && eng.timing && f % perMinute === perMinute >> 1 && f + 30 < frames) prof = { t: eng.simTime, n: 0, passes: {} };
      if (prof) {
        eng.season = seasonAt(eng.simTime);
        if (config.eras) climate.tick(dt);
        if (config.temp != null) { eng.temp = config.temp; eng.excursion = 0; }
        for (const [name, ms] of await eng.profileStep(dt)) prof.passes[name] = (prof.passes[name] || 0) + ms;
        if (++prof.n === 30) {
          const passes = Object.fromEntries(Object.entries(prof.passes).map(([k, ms]) => [k, +(ms / prof.n).toFixed(4)]));
          profile.push({ t: Math.round(prof.t), living: latest?.living ?? null, total: +Object.values(passes).reduce((a, b) => a + b, 0).toFixed(4), passes });
          prof = null;
        }
        checkErrors();
        continue;
      }
      eng.season = seasonAt(eng.simTime);
      if (config.eras) climate.tick(dt);
      if (config.temp != null) { eng.temp = config.temp; eng.excursion = 0; }
      if (f === frames - 1) eng.censusEvery = 1;
      // Before a census frame, wait until a staging buffer is free so no census is skipped. The other
      // buffer may still be in flight, so the GPU keeps working while the CPU reads the previous census,
      // which lags by at most one census (20 frames), as on the page. On the last frame wait for all.
      // (Never call queue.onSubmittedWorkDone() here: in the webgpu npm package on lavapipe async
      // callbacks can corrupt memory and abort the process.)
      const censusNext = f === frames - 1 || (eng.frameNo + 1) % eng.censusEvery === 0;
      while (censusNext && (f === frames - 1 ? eng.censusStage.some((s) => s.busy) : eng.censusStage.every((s) => s.busy))) {
        checkErrors();
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      eng.frame({ target: null, simDt: dt, time: f * dt });
      checkErrors();
      // tap: { every: frames, fn(eng, f) }, a tool's look at the world as it runs (tools/reeflab.mjs)
      if (tap && (f + 1) % tap.every === 0) await tap.fn(eng, f + 1);
    }
    while (eng.censusStage.some((s) => s.busy)) {
      checkErrors();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (!latest) throw new Error('No census received');
    const wallSeconds = (Date.now() - t0) / 1000;
    const mature = samples.filter((s) => s.t > 60);
    const summary = { finalLiving: latest.living, finalLivingFrac: latest.living / eng.count, minLivingFrac,
      meanEffSpecies: mature.length ? mature.reduce((sum, s) => sum + s.effSpecies, 0) / mature.length : null,
      finalEffSpecies: latest.effSpecies, collapses, guildLosses: lost.size, erasSeen: climate.index,
      frames, msPerFrame: wallSeconds * 1000 / frames, wallSeconds, ...(profile.length ? { profile } : {}) };
    if (snapshot) await snapshot(eng, frames);
    checkErrors();
    return { config, samples, eras: climate.history, events: climate.events, summary, outcome: summarizeRun(samples, { count: eng.count }) };
  } finally {
    Math.random = originalRandom;
    device.removeEventListener('uncapturederror', onError);
  }
}

/**
 * Matched-start forks: grow a world for config.warm simulated seconds in 1/60 s steps, set it aside, then
 * run that same moment forward for config.horizon seconds config.reps times under each of
 * config.variants ({ name, step, k }: step length in ticks, tunables on top of config.k, each set compiled
 * once), and report each fork's event rates and energy ledger per guild, its living cells by energy, and
 * with K.diag the per-guild diagnostics. Forks of one rep share their random seed, so variants compare
 * pair by pair (tools/fastforward/fork-meta.cjs, fork-diag.cjs, fork-hist.cjs).
 */
export async function runForks(device, config, { print } = {}) {
  const errors = [];
  const onError = (e) => errors.push(e.error.message);
  device.addEventListener('uncapturederror', onError);
  const originalRandom = Math.random;
  try {
    let seed = config.seed >>> 0;
    const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    Math.random = rng;
    const E = await import('./engine.js');
    const { readGenome, dietGuild } = await import('./genome.js');
    const { communitySample, DIETS } = await import('./ecostats.js');
    const { ENERGY_SLOTS, P_BYTES, DIAG_SLOTS, DIAG_STRIDE, THERMAL_LEDGER, HEAT_BINS, HEAT_BIN } = await import('./shaders.js');
    const eng = await E.createEngine(device, 'rgba8unorm', { K: config.k, hasTimestamps: false });
    if (!(await eng.allocate(config.n))) throw new Error(`could not allocate ${config.n} particles`);
    eng.resize(64, 36);
    eng.seed(config.n, { aspect: 16 / 9, rng });
    eng.censusEvery = 20;
    const climate = createClimate(eng, rng);
    eng.onCensus = (c) => { eng.abio = abioRate(c.pop[0]); };
    const warm = Math.round(config.warm * 60);
    for (let f = 0; f < warm; f++) {
      eng.season = seasonAt(eng.simTime);
      if (config.eras) climate.tick(1 / 60);
      if (config.temp != null) { eng.temp = config.temp; eng.excursion = 0; }
      while ((eng.frameNo + 1) % eng.censusEvery === 0 && eng.censusStage.every((s) => s.busy)) await new Promise((r) => setTimeout(r, 0));
      eng.frame({ target: null, simDt: 1 / 60, time: f / 60 });
    }
    while (eng.censusStage.some((s) => s.busy)) await new Promise((r) => setTimeout(r, 0));
    eng.onCensus = null;
    const snap = eng.snapshot();
    const guilds = (c) => {
      const species = [];
      for (let s = E.FIRST_LIFE; s < E.MAXK; s++) if (c.pop[s]) species.push({ pop: c.pop[s], genome: readGenome(c.genomeU32, c.genomeF32, s) });
      const cs = communitySample(species, eng.K.adhMin);
      return { living: cs.living, ...Object.fromEntries(DIETS.map((g) => [g, cs.living * cs.diet[g]])), effSpecies: cs.effSpecies, framboids: c.pop[4] };
    };
    // a species' form: its diet and body (lone cells, packed bodies, tailed or not, trees)
    const formOf = (gen) => {
      const tree = (gen.grow?.[0] ?? 0) >= 0.5 && (gen.adhesion || 0) > eng.K.adhMin;
      return `${dietGuild(gen)}.${(gen.adhesion || 0) <= eng.K.adhMin ? 'lone' : tree ? 'tree' : (gen.tail?.[0] ?? 0) > 0 ? 'tailed' : 'packed'}`;
    };
    // the living by form (tools/fastforward/forms.py compares each form's growth over the fork)
    const forms = (c) => {
      const o = {};
      for (let s = E.FIRST_LIFE; s < E.MAXK; s++) {
        if (!c.pop[s]) continue;
        const f = formOf(readGenome(c.genomeU32, c.genomeF32, s));
        o[f] = (o[f] || 0) + c.pop[s];
      }
      return o;
    };
    // an engine per distinct tunables, each loaded with the same moment
    const engines = new Map([['{}', eng]]);
    for (const v of config.variants) {
      const key = JSON.stringify(v.k || {});
      if (engines.has(key)) continue;
      const e2 = await E.createEngine(device, 'rgba8unorm', { K: { ...config.k, ...(v.k || {}) }, hasTimestamps: false });
      if (!(await e2.allocate(config.n))) throw new Error('could not allocate a variant engine');
      e2.resize(64, 36);
      e2.count = eng.count; e2.grid = eng.grid.slice();
      engines.set(key, e2);
    }
    // K.diag's counters per guild: means over the once-a-second samples (scaled back from their fixed
    // point), food in reach per hungry sample, the kill funnel per cell-second, contact per hunter sample
    const SCALE = { deepOther: 16, crowd: 16, silt: 16, pack: 16, kin: 16, speed: 1000, photo: 1000, light: 1000, force: 100, energy: 1000, overlap: 16 };
    const diagOf = (c0, c1) => {
      const out = {};
      DIETS.forEach((g, gi) => {
        const dd = (k) => (c1.diag[DIAG_STRIDE * gi + DIAG_SLOTS.indexOf(k)] - c0.diag[DIAG_STRIDE * gi + DIAG_SLOTS.indexOf(k)]) >>> 0;
        const n = dd('samples');
        if (!n) return;
        const o = (out[g] = { samples: n });
        for (const k of Object.keys(SCALE)) o[k] = dd(k) / SCALE[k] / n;
        o.perf = dd('perf') / 1000 / n;
        o.warmOff = dd('warmOff') / 8 / n - 64;
        o.hungry = dd('hungry') / n;
        o.foodInReach = dd('hungry') ? dd('hungryFood') / dd('hungry') : 0;
        for (const k of ['killOpp', 'preyInReach', 'tried', 'missed', 'lost', 'won']) o[`kill.${k}`] = dd(k) / n;
        // torn bonds over the fork (divided by cells and seconds downstream)
        o.torn = dd('torn');
        if (dd('huntSamples')) { o.preyNear = dd('preyNear') / 16 / dd('huntSamples'); o.preyNear2 = dd('preyNear2') / 16 / dd('huntSamples'); }
      });
      return out;
    };
    // a variant { kept: true } starts from the moment sent through a save file and back, as the page
    // keeps and opens one (engine.js compactState, worlds.js)
    const { encodeWorld, decodeWorld } = await import('./worlds.js');
    const keep = async (e) => {
      const st = await e.readState();
      const w = await decodeWorld(await encodeWorld({ meta: {}, cpu: st.cpu, ...E.compactState(st), page: {} }));
      e.writeState({ cpu: w.cpu, gpu: w.gpu });
    };
    const forks = [];
    for (let r = 0; r < config.reps; r++) {
      for (const v of config.variants) {
        const eng = engines.get(JSON.stringify(v.k || {}));
        eng.restore(snap);
        if (v.kept) await keep(eng);
        eng.seedValue = (snap.cpu.seedValue ^ Math.imul(r + 1, 2654435761)) >>> 0;
        eng.censusEvery = 1 << 30;
        const c0 = await eng.readCensus(), g0 = guilds(c0);
        const frames = Math.round((config.horizon * 60) / v.step), dt = v.step / 60;
        // how far each living cell moves over the fork's first second (ids matched), by form: lifeMain's speed
        // sample (K.diag) is taken before contact has its say, which a coarse step's held forces inflate
        const posOf = async () => { const q = await eng.readParticles(), W = P_BYTES / 4, m = new Map();
          for (let n = 0; n < eng.count; n++) { const k = q.u32[n * W + 4]; if (k >= E.FIRST_LIFE) m.set(q.u32[n * W + 7], [q.f32[n * W], q.f32[n * W + 1], k]); } return m; };
        const pos0 = await posOf();
        let disp = null;
        const oneSec = Math.round(60 / v.step);
        for (let f = 0; f < frames; f++) {
          eng.season = seasonAt(eng.simTime);
          eng.frame({ target: null, simDt: dt, time: eng.simTime });
          if (f + 1 === oneSec) {
            const pos1 = await posOf();
            const ww = eng.grid;
            disp = {};
            const c0d = await eng.readCensus(), fk = new Map();
            for (const [id, a] of pos0) {
              const b = pos1.get(id); if (!b || b[2] !== a[2]) continue;
              let dx = b[0] - a[0], dy = b[1] - a[1];
              dx -= ww[0] * Math.round(dx / ww[0]); dy -= ww[1] * Math.round(dy / ww[1]);
              if (!fk.has(a[2])) fk.set(a[2], formOf(readGenome(c0d.genomeU32, c0d.genomeF32, a[2])).replace('tailed', 'packed'));
              const o = (disp[fk.get(a[2])] ??= { n: 0, d: 0, d2: 0 });
              const d = Math.hypot(dx, dy); o.n++; o.d += d; o.d2 += d * d;
            }
          }
        }
        const c1 = await eng.readCensus(), g1 = guilds(c1);
        // each guild's living cells by energy as a share of their division mark
        const parts = await eng.readParticles();
        const W = P_BYTES / 4, edges = [0.05, 0.1, 0.25, 0.5, 1, 2];
        const hist = {}, gOf = new Map();
        for (let n = 0; n < eng.count; n++) {
          const kind = parts.u32[n * W + 4];
          if (kind < E.FIRST_LIFE) continue;
          let gk = gOf.get(kind);
          if (!gk) { const gen = readGenome(c1.genomeU32, c1.genomeF32, kind); gk = { guild: dietGuild(gen), reproE: gen.reproE }; gOf.set(kind, gk); }
          const x = parts.f32[n * W + 5] / gk.reproE;
          const h = (hist[gk.guild] ??= new Array(edges.length + 1).fill(0));
          let b = 0; while (b < edges.length && x >= edges[b]) b++;
          h[b]++;
        }
        if (errors.length) throw new Error(`GPU error: ${errors.slice(0, 3).join('; ')}`);
        const span = c1.simTime - c0.simTime;
        const d = (a, b, i) => ((b[i] - a[i]) >>> 0) * 60 / span;
        const out = { rep: r, variant: v.name, span, start: g0, end: g1, rates: {}, hist, forms0: forms(c0), forms1: forms(c1), disp };
        if (eng.K.diag) out.diag = diagOf(c0, c1);
        const G = { births: 2, mutants: 3, starved: 5, oldAge: 6, kills: 7, grazes: 9, scavenges: 10, bites: 11 };
        for (const [k, i] of Object.entries(G)) out.rates[k] = d(c0.globals, c1.globals, i);
        DIETS.forEach((g, gi) => {
          ['births', 'starved', 'oldAge', 'eaten'].forEach((e, ei) => { out.rates[`${g}.${e}`] = d(c0.demography, c1.demography, gi * 4 + ei); });
          DIETS.forEach((v2, vi) => { out.rates[`${g}>${v2}`] = d(c0.demography, c1.demography, 32 + gi * 5 + vi); });
          // the energy ledger counts thousandths
          ENERGY_SLOTS.forEach((slot, si) => { out.rates[`${g}.E.${slot}`] = d(c0.energy, c1.energy, gi * 8 + si) / 1000; });
          out.rates[`${g}.scalded`] = d(c0.demography, c1.demography, 20 + gi);
        });
        // heat: deaths by scalding, framboids grown, and what the living felt over the fork (the ledger
        // samples each cell once a second), with the water's field at its end
        out.rates.scalded = DIETS.reduce((a, g) => a + out.rates[`${g}.scalded`], 0);
        out.rates.framboidsMade = d(c0.energy, c1.energy, THERMAL_LEDGER.framboidsMade);
        const since = (i) => (c1.energy[i] - c0.energy[i]) >>> 0;
        const th = Array.from({ length: HEAT_BINS }, (_, b) => since(THERMAL_LEDGER.hist + b));
        const felt = th.reduce((a, b) => a + b, 0);
        const q = (p) => { let acc = 0; for (let b = 0; b < HEAT_BINS; b++) { acc += th[b]; if (acc >= p * felt) return (b + 0.5) * HEAT_BIN; } return null; };
        out.thermal = { tbg: eng.tbg, felt: felt ? { mean: th.reduce((a, h, b) => a + h * (b + 0.5) * HEAT_BIN, 0) / felt, p10: q(0.1), p50: q(0.5), p90: q(0.9), hist: th } : null,
          torpidFrac: felt ? since(THERMAL_LEDGER.torpid) / felt : 0, makerFrac: felt ? since(THERMAL_LEDGER.makers) / felt : 0,
          field: fieldStats(await eng.readThermal(), eng.tbg) };
        forks.push(out);
        print?.(`rep ${r} ${v.name}: living ${g0.living} -> ${g1.living}, kills ${out.rates.kills.toFixed(0)}/min`);
      }
    }
    return { config, start: guilds(await (async () => { eng.restore(snap); return eng.readCensus(); })()), forks };
  } finally {
    Math.random = originalRandom;
    device.removeEventListener('uncapturederror', onError);
  }
}
