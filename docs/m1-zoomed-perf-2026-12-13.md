# The M1 below 60 fps zoomed in: findings and handoff (2026-12-13)

A dated study and handoff, not yet acted on. On an M1 MacBook Pro a world at the Auto particle count drops from 60 to
30 fps (and gives up its effects) once life fills it and the view zooms in. The cause is a regression in how resolved
cells are drawn, from three commits of 2026-11-29: zoomed-in frames cost about twice what they did before them.
This page holds what was measured, how, what was ruled out, and the work proposed next, with enough detail to pick
up without the session that found it. Once the fix lands, fold the lasting parts into
[performance.md](performance.md) and move this page to [archive/](archive/README.md).

## The short of it

- **The regression.** Drawing a 32k world zoomed in, paused, on the M1: 40 px a unit **11.3 → 21.9 ms** a frame,
  80 px **11.8 → 20.7**, 150 px **11.7 → 19.9**, the world seen whole **7.4 → 11.2**. Bisected to three consecutive
  commits of 2026-11-29 (below). Nothing else since 2026-11-13 moved it; the simulation's step is no slower.
- **Where it goes** (Instruments' Metal trace, exact per pass, 40 px a unit, ms a frame): the cells' fragment shading
  3.73 → 7.98, their vertex shader (`vsPoint`) 1.14 → 2.88, `contactGather` 2.51 → 3.76, `listMain` 0.15 → 1.14.
- **Why the fragment shading slowed: register pressure.** GPU counters on the scene pass's fragment stage: before,
  ALU-bound (ALU limiter 77%, fragment occupancy 20%); now occupancy-bound (occupancy 12.7%, ALU limiter 36%). The
  darkfield rewrite's cell insides are most of it; no single part of them is.
- **The vertex shader** runs at 4% vertex occupancy and does a cell's whole work (sprite, animation record,
  partners, contacts) at each of its quad's four corners, though the corner only places the result.
- **Auto's count is a smaller, separate issue**: the M1 is sized for 30 fps by design (below), about 20% over its
  60 fps fit, about 1 ms of step. Fewer particles do not fix zoomed-in views: their cost is per pixel.
- **Proposed next** (details at the end): (1) work out each resolved cell's vertex record once in a compute pass,
  no change to the look, an estimated 1.5–2.5 ms; (2) split the insides' pipeline by the cell's size, so only cells
  drawn large compile the full darkfield insides (a look change for mid-size cells; the user has not yet approved
  it), likely 3–5 ms; (3) trim what the insides hold live, uncertain. Together (1) and (2) should bring a 40–150 px
  frame back to about 13–15 ms, 60 fps at full quality.

## The machine and how to measure on it

MacBookPro17,1 (M1, 8-core GPU), macOS 15 (Darwin 24.6), Chrome 158 (stable, `/Applications/Google Chrome.app`;
the user's own Chrome Beta may be open alongside), 1440×900 window at 2× (canvas 1440×757 CSS px), on a 65 W
charger. Check the charger first (`system_profiler SPPowerDataType | grep -i wattage`, `pmset -g batt`): an 8 W
adapter once throttled this GPU tenfold mid-run.

What worked, and the traps found on the way:

- **Compare builds on one saved world.** Worlds grown separately by each build differ more than the builds do: a
  first comparison (three fresh 32k worlds per build) showed no regression at all. `runs/perf/worlds/w32k.bin`
  (32k particles, ~23k living, saved 2026-11-12) loads in every build from 2026-11-13 to today (`runs/` is
  gitignored: it is on this Mac only). Pin its climate with `k: {lowEras: 0, eventPlan: 'none@1000000000'}`.
- **Uncapped, paused.** At 60 fps the M1 lowers its clock to the work, so a frame's GPU time at vsync reads high and
  varies run to run. `bench.mjs --uncapped` (added in this study: `--disable-gpu-vsync --disable-frame-rate-limit`)
  with `fps: 0` keeps the GPU busy and its clock steady; `speed: 0` holds the world still, so every load draws the
  same thing. Two loads of a page agree within 1–4%.
- **WebGPU's per-pass timestamps overlap on a tiled GPU** (everything reads about doubled, `fsDown` 30–50 ms): use
  them only to list passes. Exact per-pass times come from Instruments (`tools/perf/mac/mtl.sh`, below), which needs
  the passes labelled (`bench.mjs --labels` passes `--enable-dawn-features=use_user_defined_labels_in_backend`, and
  the engine must give each pass a label: see "State of the working tree").
- The bench's Chrome's GPU process is named `Google Chrome Helper (Aperitif GPU)` (Chrome 158); attach xctrace to
  the newest such process.

## Context: what Auto picks on this Mac

`calibrate` (`src/main.js`, around line 1091) measures a fresh 262k world (19 ms a frame here) and the founders'
living passes, projects the frame to a world half alive, and finds what fits 10 ms (60 fps) and 20 ms (30 fps).
Here, two runs: `n60` 77,824 and 86,016, `n30` 155,648 and 167,936. Because `n60 < AUTO_60` (102,400, `src/main.js`
line 1076), `pick()` sizes the world for 30 fps capped at `AUTO_60`: **102,400**, about 20% past the 60 fps fit
(deliberate: a world under 100k holds fewer niches; docs/performance.md, Sizing a new world).

A world grown at Max (102,400 particles, 36k living) at 1×, adaptation live, measured in a 60 fps window:

| view | fps | GPU ms | the tuner |
| --- | --- | --- | --- |
| seen whole | 59.8 | 9.3 | nothing |
| 40 px a unit | 59.7 | 13.7 | nothing |
| 100 px a unit | 58.3 | 16.1 (p95 17.6) | gave up contacts, stone, sea, haze, specks, ice, glow, insides |

At 81,920 particles (the 60 fps count) zoomed views were no better (40 px: 15.5 ms, render scale 0.85): the step is
4–6 ms either way, and zoomed in the frame is the drawing, which costs per pixel. With effects fixed (no tuner) on the
82k world: 40 px **21.8 ms** at full quality, 20.1 with every effect lowest, 8.0 at half render scale. So the tuner,
which takes 60 → 30 fps first, cannot keep 60 by giving up effects.

## The regression

### Same world, two builds (uncapped, paused, ms a frame, mean of two loads)

`fda8537` (2026-11-13, the M1 cell-shading work's last build) against today's `c17bf08`:

| view | 2026-11-13 | today | |
| --- | --- | --- | --- |
| seen whole | 8.1 | 11.3 | +40% |
| 40 px a unit | 11.6 | 21.9 | +89% |
| 80 | 11.8 | 20.7 | +75% |
| 150 | 12.3 | 19.7 | +61% |
| 300 | 13.7 | 17.1 | +24% |
| step (dispatches, 30 reps) | 2.25 | 2.11 | −6% |

### Bisection (the 243 commits touching `src/` from `fda8537` to `c17bf08`, 40 and 150 px)

Every 20th commit, then narrowed (runs/perf/m1auto/sweep*.txt):

| # | commit | date | z40 | z150 |
| --- | --- | --- | --- | --- |
| 20–140 | 84ee796 … 4632df5 | 11-14 … 11-28 | 10.6–11.4 | 10.7–11.2 |
| 143 | 1f64578 (last good) | 11-29 | 11.3 | 11.5 |
| 144 | **2245985** Unified darkfield microscopy shader | 11-29 | 16.5 | 19.3 |
| 145 | **b9ea501** organic cell physics, fluid flagella, procedural interaction FX | 11-29 | 17.6 | 19.8 |
| 146 | **dfdd196** cell event animations, SDF membrane contortion, darkfield micro-granules | 11-29 | 19.2 | 21.2 |
| 147–243 | … to today | 11-29 … 12-13 | 19.0–20.5 | 17.6–21.2 |

2245985 also lowered the insides' threshold (`v[26]` in `src/engine.js`, `interiorFrom`) from 12 to 6.5 px a
radius. **Restoring 12 in today's build changed nothing** (40 px: 21.86 against 21.88 ms; every zoom within 0.15).
The study behind the rewrite is [archive/darkfield-rendering-2026-11-29.md](archive/darkfield-rendering-2026-11-29.md).

### What the regression is made of (exact, Metal System Trace)

Paused at 40 px a unit, uncapped, ms of GPU a frame by pass and stage (1f64578 "before", today "after";
runs/perf/mac-work/t-preL-40.trace, t-nowL-40.trace):

| pass | stage | before | after |
| --- | --- | --- | --- |
| scene (`fsReproj[Film]` + cells, lines, jelly rim) | fragment | 3.73 | **7.98** |
| scene | vertex | 1.14 | **2.88** |
| `inbondReset` + `inbondGather` + `contactGather` | compute | 2.51 | **3.76** |
| `listMain` | compute | 0.15 | **1.14** |
| `shapeDirty` + `shapeBake` | compute | 0.02 | 0.32 |
| an unlabelled blit | compute | 0 | 0.50 |
| `fsComposite`, `fsMurk`, `fsStoneLitScene`, bloom, `fsField`, ... | | unchanged within 0.2 | |
| sum | vertex / fragment / compute | 1.6 / 6.4 / 5.4 | 3.5 / 11.0 / 8.0 |

(The stages overlap on the GPU, so the sums are busy time, not the frame.)

### Ablations of today's build (same world, paused, uncapped, ms a frame)

Settings (before: 1f64578; after: today):

| | 40 before | 40 after | 150 before | 150 after |
| --- | --- | --- | --- | --- |
| full | 11.2 | 22.0 | 10.7 | 19.0 |
| cells' insides off (tuner knob `interiors`) | 11.2 | 19.8 | 9.6 | 17.5 |
| every effect lowest | 9.3 | 17.6 | 8.1 | 15.8 |
| the look off | 10.8 | 21.5 | 10.7 | 19.1 |
| render scale 0.5 | 4.5 | 5.4 | 5.4 | 7.5 |

So it is the resolved cells, not the post effects; at half scale most cells fall under the resolved level of detail
and the regression almost vanishes.

Shader cuts in today's build (`tools/perf/mac/variant.py`; `false &&` before a block, ms a frame):

| variant | 40 | 150 |
| --- | --- | --- |
| today | 21.2 | 18.7 |
| ghosts drawn as living cells (no `ghostColor`) | 21.3 | 19.2 |
| no appendages (hairs, tail: `if (appendages && body < 1.0)`) | 21.6 | 19.2 |
| no new-species sparkle | 21.8 | 19.3 |
| no insides at all (`if (body > 0.0 && (given > 0.0 \|\| nucleus > 0.0))`) | **18.1** | **13.7** |
| no architectures (the 7-way `switch (arch)`) | 21.4 | 19.0 |
| no granule scatter (`if (gk > 0.001 && scWeight > 0.01)`) | 21.2 | 17.7 |
| no event effects (meal, bite, glow: `if (inside > 0.0 && rpx > 10.0)`) | 21.6 | 18.6 |
| no vacuoles (`if (rpx > 12.0 && sleep < 0.7)`) | 21.5 | 19.1 |
| architectures + scatter | 19.6 | 17.0 |
| scatter + events | 20.8 | 17.1 |
| architectures + scatter + events | 18.8 | 15.3 |
| all four | 18.9 | 14.8 |

No one part of the insides costs much; together they do. That is what register pressure looks like: the shader's
widest moment sets how many pixels run at once, and every part adds to it. Even with no insides at all the frame is
6–7 ms over the old one: the rest is in the vertex shader, `contactGather`, `listMain` and the rest of `cellColor`.

### GPU counters (Metal GPU Counters during the scene pass, 40 px a unit)

| counter (mean, %) | before, fragment | after, fragment | before, vertex | after, vertex |
| --- | --- | --- | --- | --- |
| Fragment / vertex occupancy | 20.0 | **12.7** | 4.4 | 4.2 |
| ALU limiter | **76.9** | 35.8 | 16.1 | 10.7 |
| ALU utilization | 64.4 | 33.1 | | |
| F32 utilization | 30.4 | 16.3 | | |
| Fragment input interpolation limiter | 14.2 | 9.8 | | |
| Last level cache limiter | 5.5 | 8.3 | 7.8 | 5.3 |
| Buffer read limiter | 0.7 | 0.5 | 3.8 | 4.8 |
| Texture sample limiter | 2.2 | 1.9 | | |

Before, the cells' shader was limited by arithmetic; now it is limited by how few pixels fit in flight (registers):
the ALU sits idle two thirds of the time. The vertex stage was always at ~4% occupancy and latency-bound; it now
does more work per vertex. (Counters for `listMain` and `contactGather` were not read: `ctr.py`'s stage argument
must be `Compute`.)

## The code involved

- `src/shaders.js`, DRAW_WGSL (line numbers as of c17bf08):
  - `listMain` (~6985): sorts every particle in view into the small sprites and the quad lists (full `quadN`, bare
    `bareN`, plain `plainN`, calcifying `calcN`); it calls `spriteOf` for each (~6752), which since 11-29 reads the
    animation record (`animOf`), `packFit`, warmth, thermal state... its cost rose 7×.
  - `vsPoint` (7119–7440): the per-cell vertex shader for the three quad pipelines (`pointAt`, ~6041, picks the list
    by the `NECKS` / `INTERIOR` overrides). It calls `spriteOf` again, then the partners (bond necks), contacts (up to
    six walls), squash, sway, tissue fill, and writes `PO` (~7087): 16 locations, about 59 scalars (was ~44 before
    11-29: `morph` +2, `squash` +2, `jelly` +1, `tile` +2, `neck` +4, `fx` +4). The corner (`vi`) is used only where
    `o.pos`/`o.uv` are set (three places: the small-sprite path, the main path, and after the tissue's swell).
  - `fsPointLive` (7446) → `pointColor` (7603) → `cellColor` (7910, about 700 lines) or `ghostColor`. The insides are
    the block at ~8265–8565: the five diet types' weights (`tpGraz` … `tpTest`), swirling coordinates (`qDeep`,
    `qCort`, `flow1`, `flow2`), noise (`dfNoise4`, the `dfNoise` texture), vacuoles (`dfVacuoles`), the 7-way
    `switch (arch)` (`dfOrgLobes`, `dfOrganicFlow`), granule scatter (`dfScatterCell` ×2, a third in meals), and the
    event effects. Size gates already in it: `rpx < 7.5` takes a cheap path, `heroVis = smoothstep(7, 18, rpx)` fades
    the architectures in, vacuoles from 12 px (`vacVis` 12–22), fine scatter from 15–22 px, events from 10 px.
  - Overrides that already split the cells' pipelines: `INTERIOR` (~6013), `NECKS` (~6020), `SHAPE_ATLAS` (~6341).
- `src/engine.js`: `v[26]` (~226) is `interiorFrom` (6.5 px; 1e9 with insides off; −1 for the split draw); the
  pipelines and draws of the scene (`_drawScene`), `_profileEncoder` (~3015) wraps each pass with timestamps.
- `tools/adreno/regs.sh` counts registers on a pretended Adreno 630 (Linux only, Mesa built once): the history's
  register numbers for the cell pipelines are Adreno's, not Apple's. On this Mac occupancy is the measure (counters).

## Proposed next steps

### 1. A cell's vertex record once (no change to the look)

`vsPoint` does all of a cell's work at each of four corners, at 4% occupancy, and `listMain` does its `spriteOf`
first. Plan:

1. Move `vsPoint`'s body into `fn pointCell(inst: u32) -> PO` that records the quad's centre `d`, its half-size
   `px * extent` and `extent` (in `o.pos`/`o.uv` or extra fields) instead of placing a corner, with a culled flag for
   its early returns. `vsPoint` becomes `pointCell` plus the corner (so every other view, the loupe, the close-up,
   the studio, keeps working unchanged).
2. A compute pass (`pointPrep`, one pipeline per override set: full, bare, plain) runs `pointCell` once per listed
   cell of the main view and writes the record (16 × vec4, 256 bytes) to a buffer; an indirect dispatch sized from
   the lists' counts (`quadW[1]`, `[5]`, `[9]`: a one-thread pass writes the dispatch args).
3. A slim `vsPointRec` reads the record and places the corner; the main view's three cell draws use it.
4. Index records by the cell's slot in `quadW` (the lists fill it from both ends), and cap the buffer (a huge world
   seen whole lists many resolved cells): past the cap, fall back to `vsPoint`.
5. Consider having `listMain` keep only what sorting needs (size, newborn, novel), since `pointPrep` would do the
   full `spriteOf` once.

Check with `tools/perf/mac/run.sh` (same world, 40/80/150/300) and `mtl.sh` (the scene's vertex time); the pictures
must match exactly (`tools/celllab.mjs`, `tools/popzoom.mjs`). Expected 1.5–2.5 ms back at 40–150 px.

### 2. The insides by size (a look change: ask the user first)

The full insides' registers are paid by every pixel of every cell drawn with the `INTERIOR` pipeline, though the
architectures, vacuoles and fine granules only show from about 12–22 px a radius. The 2026-11-13 work got 5 ms back
the same way (docs/performance.md, Zoomed in on the M1). Plan: a third level, e.g. an override `RICH`, with
`listMain` sending cells under some radius (try 14–18 px) to an `INTERIOR && !RICH` pipeline whose insides are the
cloud, noise and nucleus only (the `rpx < 7.5` path extended, or the full one with the switch, scatter, vacuoles
and events compiled out), so the light a cell holds stays the same (`render.test`'s LOD light passes) and the
architectures fade in over the threshold. Expected 3–5 ms at 40–150 px; check the look against today's at each zoom
(`tools/celllab.mjs --compare`).

### 3. Fewer registers in the insides (no change to the look; uncertain)

Recompute cheap values where they are used rather than holding them across the block (the five type weights, the
swirl's sines and cosines, `lightRot`, `wXY`), and look at what lives across the insides into the appendages. No
register count is available on this Mac, so each try costs a 6-minute `run.sh`; read the fragment occupancy with
`mtl.sh … counters` + `ctr.py` to see whether a change moved it.

### Also open

- `contactGather` +1.25 ms and `shapeBake` +0.3 since 11-29: not looked into.
- Auto's sizing (`AUTO_60`, `pick()`): whether a GPU just short of `AUTO_60` should get its 60 fps count instead is
  the user's call (fewer particles, a poorer world, 1 ms of step). Calibration measures the world seen whole only.
- The tuner gives up 60 fps first (`slowerFirst`); with the drawing back near 13–15 ms zoomed in, the order may not
  matter here.

## Tools (`tools/perf/mac/`, added in this study)

All on macOS with Chrome stable, from the repo root; work files go to `runs/perf/mac-work/`. Pages to compare are
built HTML files in `runs/perf/pages/NAME.html`.

- `run.sh NAME PAGE...`: times pages on `w32k`, paused, uncapped, each loaded twice (A B … B A), at
  `ZOOMS=fit,40,80,150,300` (default); prints mean GPU ms a frame. About a minute a page a zoom pair.
- `variant.py NAME 'OLD' 'NEW' [...]`: builds today's page with `src/shaders.js` edited (each OLD must occur once),
  copies it to `runs/perf/pages/NAME.html`, and restores the source.
- `bis2.sh COMMIT`: builds a commit in a worktree (`runs/perf/mac-work/wt-bis`) and times it at 40 and 150 px.
- `mtl.sh PAGE ZOOM TAG [counters]`: holds a page on `w32k` and records 3 s of Instruments' Metal System Trace (and
  Metal GPU Counters) of Chrome's GPU process, with the frame's pass names; the page needs the pass labels (below).
- `mtlpass.py TAG...`: per-pass GPU ms a frame by stage from those traces, side by side.
- `ctr.py TAG PASS [Fragment|Vertex|Compute]`: mean GPU counters while a pass's stage runs (slow: the counter table
  is ~450 MB of XML).
- Pages built: `pre.html`/`preL.html` (1f64578, `L` with pass labels), `nov13.html` (fda8537), `now.html`/`nowL.html`
  (today), `lod12.html`, `v-*.html` (the ablations), `bis-*.html` (the bisection).

To rebuild an old page: `git worktree add --detach DIR COMMIT`, `ln -s $PWD/node_modules DIR/node_modules`,
`npm run build` in DIR (`dist/` is tracked: `git checkout -f` between commits). For a labelled page apply the two
`src/engine.js` lines below to it first.

## State of the working tree (uncommitted)

- `tools/perf/bench.mjs`: `--uncapped` (no vsync, no frame-rate limit) and `--labels` (Dawn's labels on Metal's
  encoders).
- `src/engine.js`, `_profileEncoder`: each profiled pass is labelled `p${k}` (its index in the frame) and the last
  frame's pass names are kept as `eng.lastPassNames`, so a Metal trace's encoders can be named. Harmless; keep it for
  `mtl.sh` or drop it.
- `dist/tidemote.html` rebuilt from that source.
- `tools/perf/mac/` (this study's scripts) and this page.

Results: `runs/perf/m1auto/` (bench reports: `zoom1`, `zoom82`, `abl`, `abl2`, `same`, `nov*`, `c-*`, `b2-*`,
`sweep*.txt`), `runs/perf/mac-work/` (the four Metal traces of 1f64578 and today at 40 px, with and without counters).
