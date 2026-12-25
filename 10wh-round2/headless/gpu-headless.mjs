// Settles the headless claims on a real GPU (under 3 min on an RTX 2080 Super):
//   git worktree add --detach /tmp/hl 53549ae && ln -s $PWD/node_modules /tmp/hl/ && git -C /tmp/hl apply /abs/headless.patch
//   TIDEMOTE_VK=1 node gpu-headless.mjs /abs/tidemote /tmp/hl
// For each case, two runs of tools/sim.mjs (interleaved, old and new): the whole process's seconds, the loop's own ms a step, and
// what is left over (browser, compile). new b1: the new tree with a submit a step, to tell the batching from the rest.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { tmpdir } from 'node:os';
const [old, neu] = process.argv.slice(2), dir = fs.mkdtempSync(path.join(tmpdir(), 'hl-'));
const run = (tree, args, i = 0) => new Promise((res) => { const out = path.join(dir, `${Math.random()}.json`), t = Date.now();
  const c = spawn(process.execPath, [path.join(tree, 'tools/sim.mjs'), '--chrome', '--n', '32768', '--seed', String(1 + i), '--print', '1e9', '--out', out, ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
  c.on('close', (code) => { if (code) return res({ code }); const s = JSON.parse(fs.readFileSync(out)); res({ s: (Date.now() - t) / 1000, loop: s.summary.wallSeconds, ms: s.summary.msPerFrame, living: s.summary.finalLivingFrac, eff: s.summary.finalEffSpecies, gpu: s.config.adapter }); }); });
const cases = [['step 1', ['--minutes', '5']], ['step 6', ['--minutes', '15', '--step', '6']]];
for (const [name, a] of cases) for (let r = 0; r < 2; r++) for (const [who, tree, more] of [['old', old, []], ['new b1', neu, ['--batch', '1']], ['new', neu, []]]) {
  const x = await run(tree, [...a, ...more], r); console.log(name, who.padEnd(7), x.code ? `FAILED ${x.code}` : `whole ${x.s.toFixed(1)} s, loop ${x.loop.toFixed(1)} s (${x.ms.toFixed(3)} ms a step), rest ${(x.s - x.loop).toFixed(1)} s, living ${x.living.toFixed(2)} eff ${x.eff.toFixed(0)} ${r ? '' : x.gpu}`); }
// four at once, as the gate runs them
for (const [who, tree] of [['old', old], ['new', neu]]) { const t = Date.now(); await Promise.all([1, 2, 3, 4].map((i) => run(tree, cases[0][1], i))); console.log('step 1, 4 jobs', who, ((Date.now() - t) / 1000).toFixed(1), 's'); }
