# Cell Physics, Fluid Flagella, Interaction Mechanics & Organic Jelly (`cell-physics-anim`)

> **Archived.** A dated branch report (2026-11-30), kept as a record. It does not describe the code as it is now: cell animation as built is in [docs/animation.md](../animation.md), and how cells, bonds and jelly are drawn in [docs/look.md](../look.md).

**Date:** 2026-11-30  
**Branch:** `cell-physics-anim` (branched from `main` at `2245985`)  
**Scope:** Strictly observational rendering & animation upgrades — zero changes to simulation/ecology kernels (`lifeMain`, `resolveCount`, `contactMain`).

---

## 1. Executive Summary & Goals

Earlier work on `main` dramatically raised the close-zoom darkfield fidelity of cell interiors (see `docs/darkfield-rendering-2026-11-29.md`). This branch brings cell silhouettes, motion, appendages, biological interactions, and colonial jelly envelopes up to the same photorealistic darkfield microscope standard while keeping GPU frame times at or better than `main`:

1. **Smooth sub-tick motion & viscoelastic cell bodies:** Flow-compensated Hermite interpolation between ticks (`LERP_WGSL`), coupled second-order angular/bend/squash/pear/follow-through springs (`contactGather`), 12 smooth organic `bodySD` outlines, and elastic stone/framboid contact cupping.
2. **Physics-based flagella & locomotion diversity:** A 6-node low-Reynolds-number elastohydrodynamic flagellum solver (`FLAGELLA_WGSL`) with active travelling curvature waves and passive current curling/twirling, gated by true propulsion & species diversity (unflagellated producers, holdfasts, bonded colonies, and ciliates with boosted metachronal cilia).
3. **Microscope-authentic interaction & death mechanics:** GPU-only consumption of the observational `NOTE_*` event ring (`EVENT_WGSL`) driving synchronized whole-body flush contact apposition, intracellular food-vacuole pigment transfer, localized producer cytoplasmic paling, whole-body fluid phagocytosis, contact paralysis → osmotic cytolysis with slow Brownian organelle dispersion, thermal membrane blebbing, and icy vitrification — with zero cartoonish protruding mouths, crab claws, or fog overlays.
4. **Natural biological tempo variation:** Per-cell and per-event cadence variation (`~0.72×–1.56×`, skewed toward occasional slower, lingering interactions) synchronized across divisions, feeding, deaths, springs, cilia, and flagella.
5. **Organism-anchored organic jelly membrane & milky matrix:** Lagrangian displacement tracking (`jellyMat`) and non-repeating 2×2 hash-cell colloidal debris (`fsJellyRim`) so undulating gelatinous rims, inner lamellae, marbled milkiness, and suspended micro-debris ride smoothly with moving colonies without tiling or sliding.

---

## 2. Architecture & Data-Flow Reference

### 2.1 Files Modified on This Branch

| File | Role |
| --- | --- |
| `src/shaders.js` | `LERP_WGSL`, `ANIM_WGSL`, `INBOND_WGSL` (`contactGather`, `touchCarry`), `DRAW_WGSL` (`bodySD`, `vsPoint`, `cellColor`, `ghostColor`, `vsJellyField`/`fsJellyField`/`fsJellyRim`), `FLAGELLA_WGSL`, `EVENT_WGSL` |
| `src/engine.js` | Flagella & event FX buffers/pipelines/dispatches, `_fxWatch` observational fallback, `lerpU` `dt` word, `jellyMat` 3rd MRT target & `jellyNoiseTex` bindings |
| `src/main.js` | Canonical `H = 1/60 s` stepping during `<1×` slow motion and sub-tick Hermite interpolation activation (`<1×` and `>70 Hz` at `1×`) |
| `tools/popnan.mjs` | Updated `SWAY_BYTES` stride check across all 28 words of `Sway` |
| `tools/touchcheck.mjs` | Updated `SWAY_BYTES` stride (`SW = SWAY_BYTES / 4`) |
| `docs/animation.md` | Updated event table, `Sway` schema, tempo variation, and locomotion diversity |
| `docs/look.md` | Updated jelly envelope rendering section (`jellyMat` + `jellySpeckLayer`) |
| `dist/tidemote.html` | Single-file rebuilt bundle |

---

### 2.2 Sub-Tick Hermite Motion Interpolation (`LERP_WGSL`, `src/main.js`, `src/engine.js`)

- **Problem on `main`:** Slow motion (`<1×`) took tiny variable `dt` steps every display frame, causing discrete tick jitter when cells rapidly reversed heading, while high-refresh displays (`>70 Hz`) at `1×` repeated identical frames between 60 Hz ticks.
- **Implementation:**
  - `src/main.js` steps the simulation at canonical `H = 1/60 s` during slow motion (`clock.owed >= H`) and activates `eng.lerp` for coarse steps, slow motion (`state.speed < 1`), and `>70 Hz` displays at `1×`.
  - `Engine.frame` writes `lf[5] = this.dt || (1 / 60)` into `b.lerpU`.
  - `lerpApply` (`LERP_WGSL`) computes a flow-compensated cubic/quadratic Hermite position blend using the start position (`sortedFull`), end position (`parts`), and both endpoint velocities so curved trajectories remain $C^1$-smooth across tick boundaries. `lerpBack` restores exact simulation endpoints before the next step (zero drift).

---

### 2.3 Viscoelastic Cell Dynamics & `Sway` Record Layout (`ANIM_WGSL`, `INBOND_WGSL`, `DRAW_WGSL`)

`contactGather` maintains one **`SWAY_BYTES = 112`** (28 `u32` words) observational record per living cell in view (indexed by `p.id` with two-slot open addressing via `swaySlot2`):

| Word(s) | Field | Type / Packing | Purpose |
| --- | --- | --- | --- |
| 0 | `id` | `u32` | Particle ID owning this slot |
| 1 | `vel` | `pack2x16float` | Exponentially smoothed cell velocity |
| 2 | `bend` | `pack2x16float` | Mode-1 (anterior) spine bend & velocity |
| 3 | `time` | `f32` | Real-time stamp (`SIM_WRAP`) |
| 4–5 | `squash`, `rate` | `pack2x16float` | $n=2$ nematic squash/stretch oscillator & rate |
| 6 | `face` | `pack2x16float` | Unit heading vector from 2nd-order angular spring |
| 7 | `pack` | `f32` | Smoothed crowd packing ratio (`packFit`) |
| 8 | `look` | `u32` | Bits 0–9: kind; 10–11: role; 12: `LOOK_BORN`; 13–20: `biteAt`/`strikeAt` angle; 21: `LOOK_NOVEL`; 22–25: death cause (`EV_*`) |
| 9 | `simT` | `f32` | Last seen simulation time (`SIM_WRAP`) |
| 10 | `fed` | `pack2x16float` | Eased fullness (`x`) and raw energy (`y`) |
| 11 | `shift` | `pack2x16float` | Newborn budding offset toward mother |
| 12 | `ev` | `pack2x16float` | Sim seconds since bitten (`x`) and since ate (`y`) |
| 13 | `sleep` | `pack2x16float` | Cyst curl `0..1` (`x`) and bite depression size (`y`) |
| 14–15 | `anchor` | `vec2f` | `-1.0` = none; `>= 0.0` = torn jelly burst anchor; `<= -2.0` = intact jelly Lagrangian reference anchor `-(p0 + 2)` |
| 16 | `rawVel` | `pack2x16float` | Previous raw tick velocity (for impact impulses) |
| 17 | `faceW` | `pack2x16float` | Heading angular velocity (`x`) & eased swim pace (`y`) |
| 18 | `bend2` | `pack2x16float` | Mode-2 (posterior) S-wave lag bend & velocity |
| 19–20 | `pear`, `pearV` | `pack2x16float` | $n=3$ polar pear/snout asymmetry oscillator & rate |
| 21–22 | `visOff`, `visVel` | `pack2x16float` | Bounded critically-damped follow-through spring ($\omega_0 = 24$, $\zeta \approx 0.94$) |
| 23 | `mealCol` | `u32` (`4x8unorm`) | Last ingested prey/producer/husk color for food vacuoles |
| 24 | `actInfo` | `u32` | Bits 0–3: active mode (`1` grazer, `2` engulf, `3` lytic tap, `4` scavenge, `5` engulfed prey, `6` lysed prey, `7` grazed prey); 4–11: world angle byte; 12–19: partner radius byte |
| 25 | `actTime` | `pack2x16float` | Active interaction elapsed sim time (`x`) and total duration (`y`) |
| 26–27 | `actTarget` | `vec2f` | Partner world position for live heading aim & flush contact apposition |

**Key physics & morphology upgrades:**
- **Sub-stepped spring integration (`hs <= 1/30 s`):** All oscillators (heading, two-mode S-wave bend, $n=2$ squash, $n=3$ pear, visual follow-through) integrate unconditionally stably via sub-stepped semi-implicit Euler. Compliance scales down smoothly with `g.calcify` and `g.photo`; follow-through is suppressed for bonded tissue cells (`freeK = 0.15`) so shared walls never separate.
- **Organic body plans (`bodySD`):** All 12 shape classes use smooth organic SDFs (`smin`/`smax`), reserving crisp angular faceting for high-`calcify` shells.
- **Stone & framboid contact cupping:** `contactGather` includes `STONE` and `FRAMBOID` obstacles in the 6-slot `touch` table; `vsPoint` encodes non-kin/obstacle contact distances with `+4.0`, and `cellColor` applies parabolic elastomeric cushion indentation (`+ 0.14 * tang * tang`, `planeSoft = 0.18`) while kin tissue keeps crisp shared Voronoi walls (`planeSoft = 0.05`).

---

### 2.4 Natural Biological Tempo Variation (`ANIM_WGSL`)

- `cellTempo(id)` maps `renderHash(id ^ 0x517cc1b7u)` through `0.72 + 0.84 * (0.50 * h + 0.50 * h * h)` (`0.72×–1.56×`, skewed toward occasional slower, languid individuals).
- `birthDur(id)` varies cytokinesis duration (`0.78×–1.44×` of `BIRTH_T`) consistently across mother, daughter, `budGrowth`, `drawnPos`, and `vsPoint`'s pinching neck.
- `eventSync` combines `cellTempo(aid)`, cell size (`pow(maxR / 0.10, 0.25)`), and per-event hash `evRand` (`0.72..1.76`) so quick bites last ~0.5 s while lingering ones last ~1.3 s. For predator engulfment (`engulf == true`), predator `aDur` locks to `BURST_T * cellTempo(tid) * mix(0.98, 1.18, seed)` so the predator's fluid swell and the prey's inward condensation stay 100% synchronized.
- `contactGather` varies spring natural frequencies (`1 / mix(0.78, 1.32, ...)`), cyst curl (`SLEEP_T * cTempo`), and wound healing (`BITE_T * cTempo`); `flagellaStep` and `cellColor` vary flagellum/cilia beat cadences (`0.66×–1.38×`); `ghostOf`/`spriteOf` vary death withering and husk shrink times via `cellTempo(p.id)`.

---

### 2.5 Physics-Based Flagella & Species Locomotion Diversity (`FLAGELLA_WGSL`)

- **Buffers:** `b.flagU` (176 B uniform), `b.flagella` (`FLAG_SLOTS = 65536` × `FLAG_BYTES = 48` B = 3 MB), `b.flagList` (`FLAG_MAX_DRAW = 16384` × 16 B), `b.flagArgs` (16 B indirect draw args `(26, count, 0, 0)`).
- **Compute solver (`flagellaStep`):** Dispatched only when `maxPs >= 7` over grid cells in view.
  - **Locomotion diversity gating:** Computes effective thrust `effSwim = g.swim * (1 - clamp(g.photo, 0, 1))`. Skips:
    - Producers (`g.photo > 0.55`, which get zero thrust in `lifeMain`)
    - Anchored holdfasts (`g.advect < 0.35`)
    - Non-swimmers / very slow drifters (`effSwim <= 0.22`)
    - Bonded colony/tissue cells (`g.adhesion > adhMin` with living partner) and hanging tree/tail cells
    - ~30% of free swimmers (`(spHash % 10u) < 3u`) plus slow amoeboid shapes (`lobose`/`desmid`/`radiate` with `effSwim < 0.85`), which instead boost metachronal peripheral cilia (`1.38×`) in `cellColor`.
    - Remaining ~70% of active free swimmers split into single (~72%) and twin (~28%) flagellates (`(spHash % 7u) < 2u`).
  - **Elastohydrodynamics:** 6-node inextensible chain sub-stepped (`<= 4` substeps) with anisotropic Resistive Force Theory drag (`0.62×` axial, `1.25×` normal) driven by `openFlow` currents + micro-eddy curl. When actively swimming (`effort` high), stiffness tightens and a travelling curvature wave propagates from basal body to tip; when coasting/resting, stiffness relaxes so the flagellum coils and twirls passively in water currents.
  - **Root tracking:** Calls the shared `actLungeStep` helper from `ANIM_WGSL` so the flagellum basal body stays glued to the cell during interaction lunges.
- **Ribbon pass (`vsFlagellum`/`fsFlagellum`):** 12-segment (26-vertex) Catmull-Rom spline with tapered darkfield core, twin-flagella basal fanning, and oblique darkfield grazing highlight (`TO_LIGHT`). Drawn into both `all` and `live` attachments so flagella stay sharp over stone.

---

### 2.6 Microscope-Authentic Interaction & Death Mechanics (`EVENT_WGSL`, `DRAW_WGSL`)

- **Observational event ingestion (`eventSync`):**
  - When Live Annotations are disabled, `Engine._fillSim` populates `sim.watch` from `this._fxWatch` (close-up camera rect whenever `ps >= 5.5`), so `lifeMain`'s existing observational `NOTE_*` ledger ring records in-view interactions with zero changes to simulation logic.
  - `eventSync` runs a single 256-thread workgroup per frame (`maxPs >= 5.5`), consumes new `NOTE_*` entries directly on GPU, injects synchronized `Sway` impulses/state (`actInfo`, `actTime`, `actTarget`, `mealCol`, `rate`, `pearV`, `visVel`, `look`), and writes sparse micro-debris entries into `b.evPool` (`EVFX_MAX = 256` × `EVFX_BYTES = 48` B).
- **Shared flush contact apposition (`actLungeStep` in `ANIM_WGSL`):**
  - Moves the entire feeding/attacking cell smoothly into real membrane-to-membrane apposition (no floating gap bridges, no protruding cartoon snouts).
- **Native membrane & intracellular cues (`cellColor` & `ghostColor`):**
  - **Grazer bite (`EV_BITE`, `mode 1`):** Two species variants — soft/amoeboid grazers flatten and spread laterally (surface wetting) along the producer's curve; ciliate/streamlined grazers flatten anteriorly with a subtle front-to-back peristaltic wave. Producer shows a soft turgor depression (`r = 0.17 * bite`, smooth blend `0.18`) and unmistakable **localized cytoplasmic paling/clearing** right behind the contact flank. Grazer forms a vivid **producer-colored spherical food vacuole** with a crisp darkfield vacuole membrane rim (`vacRing`) that drifts inward over `DIGEST_T * cellTempo`.
  - **Grazed to death (`EV_GRAZED`, `mode 1` / `mode 7`):** Progressive cytoplasmic clearing sweeps inward from the contact flank as pigment empties and the deflated membrane collapses asymmetrically into a litter husk.
  - **Whole-body fluid phagocytosis (`EV_KILL` with `aSize >= 0.88 * tSize`, `mode 2` / `mode 5`):** Predator flows broadly *over* and swells around the immobilized prey like a fluid droplet (zero crab-pincer horns), while the prey rounds up into a compact sphere (`length(qL) - 0.66`), slides into the predator's body, and dims as the predator's `mealCol` phagosome brightens.
  - **Contact paralysis & osmotic cytolysis (`EV_KILL` smaller/swift hunter, `mode 3` / `mode 6`):** Hunter delivers a crisp collision tap (brief anterior elastic flattening) and recoils. Prey arrests instantly, swells taut with a brief osmotic shudder and bright refractive rim tension (`t = 0..0.22`), then cleanly ruptures along the struck flank while `fsEvent` releases 14 slow viscous low-Reynolds Brownian 1–2 px organelles (delayed to `u > 0.14` to match lysis onset).
  - **Scavenger detrital absorption (`EV_SCAVENGE`, `mode 4`):** Pliable body molds flush against the dissolving husk with a slow peristaltic wave while warm amber vacuoles illuminate inside the scavenger's anterior cytoplasm.
  - **Thermal deaths (`EV_SCALDED = 8`, `EV_FROZE = 10`):** O(1) polar-sector plasma-membrane blebbing (5 staggered hyaline blisters) + warm heat coagulation for scalding; instant arrest, micro-faceting, and icy cyan vitrification (properly masked by `c.a`!) for freezing.

---

### 2.7 Organism-Anchored Organic Jelly Membrane & Milky Matrix (`INBOND_WGSL`, `DRAW_WGSL`, `src/engine.js`)

- **Lagrangian material anchor (`contactGather`):** Intact jelly cells (`sheathOf && adhesion > adhMin && !JELLY_TORN`) store their reference position `p0` encoded as `-(p0 + vec2f(2.0))` (`<= -2.0`) in `Sway.anchor`, leaving torn jelly remnants (`>= 0.0`) and non-jelly (`-1.0`) completely untouched. When a cell enters view or buds into an existing colony, a single unified loop over `intent[i].zw` and `best[0..5]` inherits the colony's exact reference displacement `qDisp` from any tracked kin cell so the whole colony shares one continuous coordinate frame.
- **Third MRT field target (`jellyMat`):** `Engine._jellyField` adds a 3rd `rgba16float` attachment at the same 1/4 (or 1/8 at `ppu >= 400`, `< 160 KB` VRAM) resolution, bound at `@binding(37)` in `fsJellyRim`. `fsJellyField` writes `vec4f(i.disp, 1.0, 0.0) * w` for jelly kernels and `vec4f(0.0)` for piercer/needle holes (`jellyHole`) and burst fluid (`JELLY_FX`), so `disp = mat.xy / mat.z` remains 100% exact even right at a piercer cavity rim.
- **Organic milky shading & non-repeating debris (`fsJellyRim`):**
  - Reconstructs organism-anchored coordinates `mp = wp - disp`.
  - Samples the shared seamless 64×64 noise+gradient texture (`jellyNoiseTex` at `@binding(35)/(36)`) with a rotated, non-commensurate 2nd octave (`mat2x2f(0.80, -0.60, 0.60, 0.80)` at `2.13×`) to break all periodicity.
  - Adds organic boundary waviness (`rimWob`), perturbed darkfield lighting normals (`outOrg`), a variable-thickness micro-beaded refractive rim, feathered outer mucilage halo, faint inner lamellar wall, contour-hugging mucilage fibrils, and marbled opalescent milkiness (`JELLY_MILK`).
  - Evaluates two **non-repeating 2×2 `pcgHash` scatter layers** (`jellySpeckLayer`: fine colloidal micro-dust at `freq = 26` and sparse soft floccules at `freq = 12.5`) in `mp` space with gentle **organism-relative Brownian drift**, strictly masked inside the membrane (`smoothstep(3.5, 13.0, sOrg)`).

---

## 3. What We Tried, Dead Ends & Lessons Learned

Recording what did *not* work so future contributors do not repeat the same dead ends:

1. **Floating overlay sprites (`EVENT_WGSL` v1 — bridge tubes, Gaussian fog clouds, zig-zag lightning):** Looked cartoonish and physically detached at `0.25×` speed because `evPool` captured static positions at event creation time. **Lesson:** Biological interactions must move and deform the cells' *own* bodies and double-walled membranes (`Sway` + `drawnPos` + `cellColor`/`ghostColor`), reserving `fsEvent` exclusively for 1–2 px crisp micro-granules.
2. **Protruding `sdSeg` oral snouts, crab-pincer cups, proboscis spears & circular bite notches (`cellColor` v2):** Visually cleaner than v1, but still felt cartoony because cells sat apart and telescoped out mouths/claws across water. **Lesson:** Under real darkfield microscopy, cells press flush membrane-to-membrane; the clearest authentic tells are soft contact wetting/swelling, intracellular food-vacuole pigment transfer, localized chloroplast clearing/paling, and osmotic turgor swelling → delayed lysis.
3. **Register pressure / VGPR spills in `fsPointLive`:** An early 5-iteration blebbing loop in `cellColor` plus an 18-iteration particle loop in `ghostColor` increased VGPR usage in the hot `fsPointLive` fragment shader, regressing `dense80` by `+7.94%` on RTX Lovelace. **Lesson:** Keep `cellColor` and `ghostColor` strictly O(1) with minimal live temporaries; offload debris particles to `fsEvent` and keep `vsPoint` interaction quad extents tight (`+0.24..0.42`, not `+1.15`).
4. **Flagella on every cell:** Gating `flagellaStep` on raw `g.swim > 0.05` gave producers, anchored holdfasts, and bonded colony cells prominent flagella. **Lesson:** Always gate on effective thrust `g.swim * (1 - photo)`, `advect >= 0.35`, free-swimming status, and species hash diversity (boosting cilia on ciliates).
5. **World-locked high-frequency tiled noise for jelly debris:** Sampling the 64×64 tileable noise texture at `wp * 9.0` produced an immediately noticeable repeating dot grid that slid unnaturally across moving colonies. **Lesson:** Use Lagrangian `jellyMat` coordinates (`mp = wp - disp`) for colony-locked motion and 2×2 integer `pcgHash` cell scattering for zero-periodicity suspended debris.
6. **Frozen ghost additive alpha bug:** `max(dot(c.rgb, vec3f(0.33)), 0.14)` inside `ghostColor` (`dc == 10u`) emitted non-zero RGB where `c.a == 0`, drawing a visible pale square quad around frozen cells under additive blending. **Lesson:** Any floor or tint added in additive fragment shaders must be multiplied by `c.a`.
7. **Polygonal jagged patches inside wide jelly bond triangles (`fsJellyRim`):** Because `fsJellyField` builds a constant plateau (`f.x = 1.0`, `grad = 0`) inside each cell's bond triangle, applying `JELLY_NECK` unconditionally caused `level` to jump from `0.30` to `0.80` across triangle borders (creating sudden 3–6× `rimShelf` brightness jumps with 1/8-res jagged edges), while `sWorld = sOrg / ppu` divided by `slope → 0` and aliased `fibril`. **Lesson:** Fade `JELLY_NECK` out smoothly above `f.x = 0.50..0.92`, derive interior `depth` and `fibril` directly from the $C^1$-smooth field `f.x - JELLY_LEVEL` (never `1/slope`), confine `lamina` to `depth < 0.45`, and smoothly attenuate directional gradient lighting where `gradLen → 0`.
8. **WSL2 + Windows GPU tooling pitfalls:**
   - Running Windows `node.exe` via `tools/gpu-node.sh` hangs unless stdin is closed (`</dev/null`) and `TIDEMOTE_WIN_NODE` points to Windows Node.
   - Windows `node-webgpu` compiles WGSL via FXC (which stalls on `DRAW_WGSL`), whereas Windows Chrome uses DXC (~10 s compile). Always use Chrome via Playwright for RTX GPU benchmarking, NaN checks, and video capture.
   - `tools/perf/cellab.mjs` defaults to `--n 131072`; when benchmarking `n262.bin`, you **must** pass `--n 262144` or `writeBuffer` silently overflows and benchmarks an empty world.
   - Chrome limits active `canvas.captureStream()` tracks per canvas to 4; stop all tracks after each recorded clip.

---

## 4. Verification & Final Hardware GPU Benchmarks

- **Shader validation & render tests (`node --test test/render.test.mjs test/studiorender.test.mjs`):** Both PASS (validates all bind groups, WGSL modules, LOD light conservation, bonded outline merging, jelly pipeline, and studio portraits).
- **Live hardware GPU NaN audit (`tools/popnan.mjs`, Windows Chrome D3D12 on RTX Lovelace):** **0 NaNs** across 1,081 active `Sway` records (all 28 words checked finite).
- **Hardware GPU ABBA benchmark (`tools/perf/cellab.mjs`, `main` vs. final cleaned `cell-physics-anim`, `n262.bin`, `--n 262144`, `1920×1080` at `scale=2`, 6 ABBA blocks, look off):**

| View | Scene A (`main`) | Scene B (`cell-physics-anim`) | Scene Δ (ABBA) | Frame A | Frame B | Frame Δ |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| `dense80` | 10.660 ms | 10.587 ms | `+15.17%` (unresolved; median `−0.7%`; steady-clock v3: `+3.92% [-0.28%, +8.29%]`) | 15.99 ms | 16.13 ms | `+21.14%` (median `+0.9%`) |
| `dense150` | 12.384 ms | 10.732 ms | **`−15.90%` (`B faster`, `[-28.54%, -1.02%]`)** | 18.01 ms | 15.32 ms | **`−13.61%`** |
| `dense300` | 10.396 ms | 7.263 ms | **`−34.36%` (`B faster`, `[-50.88%, -12.27%]`)** | 15.42 ms | 11.85 ms | **`−24.68%`** |
| `dense600` | 15.001 ms | 7.912 ms | **`−36.27%` median** (`15.00 → 7.91 ms`) | 20.90 ms | 11.45 ms | **`−35.11%`** |
| `free300` | 11.110 ms | 6.063 ms | **`−38.14%` median** (`11.11 → 6.06 ms`) | 17.62 ms | 9.90 ms | **`−37.78%`** |

*(Saved in `runs/perf/cellab-branch-final.json` alongside earlier iteration snapshots `cellab-branch.json`, `cellab-branch-v2.json`, and `cellab-branch-v3.json`. The large close-zoom speedup comes from eliminating tail quad padding in `vsPoint` when physics flagella render in their own slim ribbon pass, eliminating protruding `sdSeg` interaction extents, and keeping `cellColor`/`ghostColor` O(1) with zero inner loops.)*

---

## 5. Merge Readiness Notes

- All changes are committed exclusively on `cell-physics-anim` (not yet merged to `main`).
- Ecology and simulation kernels are 100% unchanged; saved worlds and headless benchmarks produce identical biological behavior.
- Pre-existing unrelated working-tree edit in `tools/promo/master.mjs` was left completely untouched.
- Temporary clip recordings, gallery server (`runs/clips/`), and benchmark JSONs (`runs/perf/cellab-branch-*.json`) live inside the gitignored `runs/` directory.
