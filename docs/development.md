# Developing Tidemote

Building the page, where the code lives, testing, and running the ecology headlessly. `CLAUDE.md` at the root lists
every check and lab tool with the command that runs it; this page is the orientation.

## Building

The source is a handful of ES modules in `src/`. `build.mjs` uses esbuild to bundle `src/main.js` into a readable IIFE, inserts it into `src/page.html`, and writes `dist/tidemote.html`:

```sh
npm install
npm run build
```

esbuild preserves module scope, so top-level names can be reused across files.

`npm run build:site` also writes the page and its version into `site/` for tidemote.com ([web.md](web.md)), and
`node build.mjs --locale L` builds it in another locale's words ([i18n.md](i18n.md)). The desktop app is its own
package in `desktop/` ([desktop.md](desktop.md), [release.md](release.md)).

## Layout

| Path | What it holds |
| --- | --- |
| `src/shaders.js` | All WGSL: the simulation passes (binning, counting sort, matter, life), picking, point and bond rendering, post-processing. `DEFAULT_K` holds every tunable constant. |
| `src/engine.js` | The WebGPU engine: buffers, pipelines, the per-frame pass sequence, census and pick readbacks, and the focus/highlight filter. |
| `src/genome.js` | CPU genome helpers: founding archetypes, packing and decoding, colors, affinities, role shares, and diet/mobility guilds. |
| `src/climate.js` | Shared seasons, climate eras and abiogenesis rules. |
| `src/eras.js`, `src/eraname.js` | Era names: each era named as it begins for what marks it (the water's warmth, the light, the water's level, the pool's last event, the life holding the pool) in one of a dozen patterns, kept as English keys (`eras.js`, pure, tested in `test/eras.test.js`) and given in the page's words by `eraname.js`. |
| `src/main.js` | The page: calibration, camera, organism tracing, species registry and naming, the census column, settings (display and performance), input. |
| `src/registry.js` | The species and genera on record as newcomers join them: the names taken, the genus nearest a genome, and the indexes that find both (the only way to add, drop or rename one). |
| `src/specimen.js` | The specimen panel (a picked cell or grain, or a species opened by name). |
| `src/lab.js` | The Field Lab: species, lineage, census, charts, log and guide. |
| `src/tip.js`, `src/charts.js`, `src/bands.js`, `src/glyphs.js`, `src/fmt.js` | Hints (glossary terms and control hints), census-history charts, the census chart's bands drawn by the pixel (old worlds), species emblems, shared formatting. |
| `src/guide.js` | Glossary (hints) and field-guide text. |
| `src/input/`, `src/rose.js` | Keys and controllers (docs/controller.md): `actions.js` (the one table of what each key and gamepad button does, and the Controls dialog's rows), `pad.js` (the Gamepad API read each frame into presses, taps, holds and sticks), `mode.js` (keys or a controller in use, and what points), `glyphs.js` (Xbox, PlayStation, Switch and Steam Deck buttons as drawn), `focus.js` (focus moved by direction within a panel), `controls.js` (the Controls dialog's table); `rose.js` the rings a bumper holds open (the tools, the view). |
| `src/page.html`, `src/page.css` | Markup and styles. The bundled script is inserted at `/*__SCRIPT__*/`, the styles at `/*__STYLE__*/`. |
| `src/audio/` | The soundtrack: `ugens.js` and `voices.js` (a sample-level port of SuperCollider voices, effects and mastering), `mapping.js` (genome → voice), `motif.js` (genome → song, its description and comparison), `listen.js` (decoding the GPU listening scan), `field.js` (scan → notes and the far swarm), `conductor.js` (pulse, harmony, sea, waves and drone), `score.js` (the long form: each era's ensemble, interludes, the modulation between eras), `worklet.js` (the AudioWorklet), `sound.js` (main-thread controller). |
| `tools/audio-parity/` | Renders the same events in SuperCollider and in the JS engine and compares them. |
| `tools/sim.mjs`, `tools/compare.mjs` | Headless ecology runs and comparisons across seeds (see below). |

More of the page's modules, each described where it matters: `src/hand.js`, `src/bench.js`, `src/pipette.js`,
`src/cabinet.js` ([hand.md](hand.md)); `src/chronicler.js`, `src/card.js`, `src/film.js` ([chronicler.md](chronicler.md),
[film.md](film.md)); `src/director.js` (the auto camera); `src/notes.js`, `src/noteview.js`
([annotations.md](annotations.md)); `src/worlds.js` (saves); `src/look.js` ([look.md](look.md)); `src/hdr.js`
([hdr.md](hdr.md)); `src/sea.js` ([catastrophes.md](catastrophes.md)); `src/headless.js` and `src/ecostats.js`
(headless runs, below); `src/i18n.js` ([i18n.md](i18n.md)); `src/achievements.js` ([desktop.md](desktop.md)).

## Testing

`npm test` runs the unit tests (`test/*.test.js`) and a short headless smoke run; the smoke test uses Chromium when
an executable is available and falls back to Dawn with `--cpu` if it is missing or cannot launch. Browser checks
of the built page (UI audit, keys, controller, menu, ride, PWA, speeds, HDR) are listed in `CLAUDE.md`; run the ones
that cover what you changed.

Every ecological change goes through the balance regression gate (`npm run gate`, 32 seeds × 30 minutes against
`balance/baseline-32k-30m.json`), run before and after: [headless-gpu.md](headless-gpu.md).

## Running the ecology headlessly

Install dependencies at the repo root with `npm install`. `tools/sim.mjs` runs the page's ecology, including climate eras and steady abiogenesis, without rendering or real-time pacing. Defaults: 8192 particles, 10 simulated minutes, samples every 5 simulated seconds and stdout every 30 seconds.

Use `--chrome` on machines without a GPU: headless Chromium runs WebGPU through SwiftShader, with `PLAYWRIGHT_CHROMIUM` available to override the executable. On real GPUs, omit `--chrome` to use Dawn (`webgpu`); `--cpu` selects Mesa lavapipe for Dawn, whose async readbacks can corrupt memory and abort longer runs on GPU-less machines.

```sh
node tools/sim.mjs --chrome --n 4096 --minutes 10 --seed 11 --out run.json
node tools/sim.mjs --k '{"bite":0.08}' --out run.json      # unknown keys are rejected; see DEFAULT_K
node tools/sim.mjs --minutes 1 --png world.png
node tools/compare.mjs --chrome --seeds 4 --minutes 10 --n 8192 --jobs 2 --out runs/ base '{}' steady '{"eras":false}'
```

On a GPU, `tools/ensemble.mjs` runs one configuration across many seeds and checks it statistically against a saved baseline; it is the regression gate for ecology changes. Under WSL, prefix headless tools with `tools/gpu-node.sh` to reach the GPU through Windows. See [headless-gpu.md](headless-gpu.md):

```sh
tools/gpu-node.sh tools/ensemble.mjs --runs 32 --minutes 30 --n 32768 --k '{"armor":0.5}' --out runs/armor05 \
  --baseline balance/baseline-32k-30m.json --targets balance/targets.json
```

`--no-eras` disables climate eras; `--sample` and `--print` set simulated-second intervals. JSON contains config, samples (composition, diversity, ledger rates per simulated minute and climate), eras and summary metrics. Metrics requiring observations after 60 seconds are `null` in shorter runs. Shares are fractions of living cells. `--png` renders the final frame with Dawn only; optional `ZOOM=1,4` writes separate zoom images, and `HEAT=0,1,2` the heat map off, as shimmer and as a thermal camera, and `FRAMBOID=1` centers on the densest cluster of framboids. Each sample has a `thermal` block: the background water, the warmth the living feel (p10/p50/p90), their preferred temperatures (mean and spread), the torpid and heat-maker shares and heat deaths per guild. `photoTaxis` gives each guild's mean phototaxis gene and the share carrying it, and `spatial` (once a simulated minute) each guild's `lit`, the mean light where its cells are, beside the world's `litWorld`. `--k '{"heat":0}'` turns heat off. `--help` lists the CLI options.

Add `--aim` to center PNGs on the living cell with the most incoming bonds (a body’s hub),
falling back to the world center if no living cells remain. `--render-bench`
uses GPU timestamps for 180 paused render frames per zoom after warmup, and saves a
`-timing.json` beside the PNGs (requires a timestamp-capable Dawn adapter). Under WSL,
include `ZOOM:W:H` in `WSLENV` when using those variables through `tools/gpu-node.sh`.

Comparison configs accept `k` overrides and an `eras` boolean. Runs use seeds 1 through `--seeds`, run up to `--jobs` children, save each JSON, and print means ± sample standard deviations plus per-seed results. Dawn runs limit lavapipe threads per child; Chromium's SwiftShader manages its own threads. Run the smoke test and unit tests with `npm test`; the smoke test uses Chromium when an executable is available and falls back to Dawn with `--cpu` if it is missing or cannot launch.
