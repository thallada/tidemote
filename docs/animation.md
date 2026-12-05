# Cell events, animated

Up close, the moments that change a cell used to happen in a single frame: a newborn appeared at full
size beside its mother with a bright flash, a dying cell swapped for its husk, a cyst switched to gray,
an eaten husk vanished. They are now drawn as short animations. All of it is observational: the
ecology is untouched (nothing here is read by `lifeMain` or `resolveCount`).

## How it works

`contactGather` (INBOND_WGSL) keeps a `SWAY_BYTES` (112-byte) observational record per living cell in view,
by ID (`Sway`), updated from how the cell moved and changed since it was last seen:

- **Smooth motion & viscoelastic deformation:** `lerpApply` uses flow-compensated quadratic Hermite
  velocity-tangent interpolation between simulation ticks (enabled in slow motion and on high-refresh
  displays at 1×). Per-cell heading runs on a second-order angular spring (`faceW`), driving a coupled
  two-mode S-wave spine bend (`bend`, `bend2`), an $n=2$ squash/stretch oscillator (`squash`, `rate`)
  excited by unsmoothed impact impulses, an $n=3$ polar pear/snout oscillator (`pear`, `pearV`), and a
  bounded critically-damped visual follow-through spring (`visOff`, `visVel`). Compliance scales with
  `calcify` and `photo` so soft naked cells deform richly while calcified shells stay taut.
- **Organic body plans & stone contacts:** all 12 `bodySD` plans use smooth organic SDFs (`smin`/`smax`),
  reserving crisp faceting for high-`calcify` shells. `contactGather` and `vsPoint` include `STONE` and
  `FRAMBOID` obstacles alongside living neighbors, indenting soft membranes with curved elastomeric
  indentation.
- **Event & state tracking** (in sim time, so animations hold when paused and hurry at fast speeds):
  - **Natural tempo variation:** `cellTempo(id)` and per-event variance give each cell and interaction its own organic cadence (~0.72×–1.56× across cytokinesis, bites, wound healing, engulfment, lytic strikes, scavenging, death withering, cyst curling, viscoelastic spring frequencies, cilia, and flagella) so some cells and bites linger noticeably slower while others move briskly.
  - `look`: its kind and role, whether it was seen born, whether it was born a new species, and the
    angle of the last bite or fatal strike (`biteAt`/`strikeAt`).
  - `fed`: its fullness, eased (so giving birth or being bitten dims it smoothly), and its raw energy,
    to see the next jump.
  - `shift`: a newborn's offset toward its mother.
  - `ev`: sim seconds since it was bitten and since it ate.
  - `sleep`: how far it has curled up into a cyst, and the bite's size.
  - `mealCol`: the last prey or producer color ingested, tinting internal phagosome vacuoles.
  - `actInfo`, `actTime`, `actTarget`: active biological interaction state (mode, sim-time age/duration,
    and target world position) driving live heading alignment, physical body lunges/swallowing in
    `drawnPos`, and native SDF membrane contortions inside `cellColor`.

The six neighbors each cell presses on (`touch`, living cells plus nearby stone/framboid obstacles) are
kept beside its record, row for row with the sway table. Only half the grid cells in view search for them
each frame (a quarter when the tuner asks, `contacts`); the rest take back theirs, carried through each
step's sort by `touchCarry`. A grid cell with a cell that has no contacts from the last gathering (a
newborn first seen) searches anyway, and a bite's or a birth's drop in energy seen on a frame that did not
search is judged on the cell's next frame, which does: no event is missed, at most a frame or three late
(docs/performance.md, Doing less work; `tools/touchcheck.mjs` checks the contacts against a search on the CPU).

## Physics-based flagella and cilia

`FLAGELLA_WGSL` replaces the rigid sine tail on resolved live swimmers (`maxPs >= 7`) with a 6-node
low-Reynolds-number elastohydrodynamic solver (`flagellaStep`) and a 12-segment tapered Catmull-Rom
darkfield ribbon pass (`vsFlagellum` / `fsFlagellum`), supporting single and twin flagella:

- **Active swimming:** an effort-driven travelling curvature wave propagates from basal body to tip as the
  cell accelerates.
- **Passive drifting:** when resting or coasting, elastic stiffness relaxes and Resistive Force Theory
  anisotropic drag advects the chain with `openFlow` ocean currents plus micro-eddy curl so flagella float,
  coil, and twirl behind the cell in the water.
- **Locomotion diversity:** only free, active swimmers with non-photosynthetic propulsion grow flagella
  (producers, anchored holdfasts, bonded tissue/colony cells, slow amoeboid shapes, and ~30% of free
  swimmers remain unflagellated). Unflagellated swimmers boost metachronal peripheral cilia instead, while
  flagellated swimmers split between single (~72%) and twin (~28%) flagella.
- **Metachronal cilia:** peripheral cilia in `cellColor` modulate beat amplitude and wave speed with
  swimming pace, turning, and thermal torpor.

## The motion's clock: the world's pace

A cell's own motion runs on a clock of its own, `Engine.animTime` (`_animTick`), not on real time: the page
gives each frame the world's speed (`animRate`: 0 while paused), eased over a tenth of a second and capped at
`ANIM_RATE_MAX` (4x; faster, a beat only blurs). Flagella beat on it (`FlagU.anim`; a paused one is held
mid-beat, not started afresh), cell shapes flow, cilia beat, insides stream, cells pulse and bonds and jelly
stream on it (`view.anim`), and `contactGather`'s shape springs (heading, bend, squash, pear, the follow-through)
step by real time times that rate, but never faster than real time (`dtA`): a paused cell holds its pose and a slowed
one moves slowly, while sped up with the world the springs rang 2-4x as fast and a crowd quivered. Real
time (`view.time`) stays for what belongs to the viewer: a selection's pulse, a new species' sparkle, the
dither, the water's murk, and whether a record is fresh. Paused, two frames 0.5 s apart differ only by the
water's noise.

## Smooth at any speed (2026-11-30)

Every change a cell's drawing makes should be eased, never a jump from one frame to the next:

- **The velocity the shape follows** (`Sway.vel`) is eased over 0.065 s of the world's time and at least 0.15 s of real
  time: in a crowd, contact's pushes swap a cell's velocity every tick, and at 2x and faster every frame shows a new
  one. A raw knock (`dvRaw`) counts only where the cell is not packed (`Sway.pack`), and a cell barely moving keeps its
  heading (the heading's spring steered at 4% where it stands still, from 25%). Measured on one saved world's most
  crowded spot (`runs/shake/drawjit.mjs`, scratch: frames driven one at a time, sway records read back), per frame:
  heading 29 → 7 mrad at 2x and 64 → 7 at 4x, squash 27 → 9 and 40 → 11, bend 26 → 7 and 73 → 6 (1x: 5, 7, 6 before
  and after).
- **Tissue** (`tile.x`, a tight species' cells filling out to shared walls) was all or none on whether any kin was
  within reach: one drifting past the reach, dying, or pushed out of the six contacts kept turned a packed polygon back
  into its own star shape at once. Each kin contact now counts as it nears (whole once pressed, none at the reach), and
  `contactGather` eases the sum over 0.2 s of the motion's clock into `Sway.ease`, which vsPoint reads.
- **A dying neighbor** was dropped from the contacts at once (a husk is not living), so the walls pressed against it
  sprang round. Ghosts are gathered as contacts while drawn, and a wall against one recedes as it fades into its husk.
- **A carcass eaten** (by a scavenger or a grazer) becomes a grain of silt at once and vanished. It was then drawn as
  its ghost started afresh where it lay, fading into its husk's yellow (a dead cell seen again, even one whose ghost had
  long given way to its husk, beside the eater: "yellow ghosts"). Now one whose record is kept (`eatenOf`: how long it
  had been dead when eaten, read against the records' clock, `View.simRec`) is drawn going into its eater over
  `EATEN_GHOST_T` (0.4 s): its ghost carrying on as it was, or its husk if the ghost was over, shrinking as it is drawn
  into the eater, whose place `eventSync` keeps in its record (`actInfo` 8). In a saved world's scavenging, 74 eaten in
  12 s about the camera, most 0.02-0.3 s after dying; 7 eaten after their ghost was over.
- **A cell's contacts** (`touch`, the six nearest it is flattened against) came and went at once: among a mat's
  cells a neighbor at about the sixth's distance traded places with another at each jostle (a set changed for 1-5% of
  cells a frame at 1x and 2x), one lost from a full list vanished, and a dying cell's list, no longer gathered, was
  read by its ghost for 0.2 s with indices the steps' sorts had given to other particles (walls against random cells).
  Now a search counts the contacts already kept 15% nearer (churn down tenfold); each contact carries how far its wall is
  let in (`TOUCH_IDX`, the top four bits: rising a gathering at a time, about a quarter of a second), one no longer among
  the nearest stays marked leaving (`TOUCH_LEAVING`) and falls as long, and where all six are full a leaving wall keeps
  its place over a new one not yet shown, so one gives way to the other; vsPoint draws each wall that far in (from
  beyond the tissue's fill, 1.2). A ghost's list follows the sorts (touchCarry) while it is drawn, and a living cell's
  is read only as gathered that frame. Walls let in or out by more than half in one frame, read back from one saved
  world's mat (`runs/shake/touchflip.mjs`, scratch): 68 → 0 at 1x and 122 → 0 at 2x in 60 frames.
- **The records' sim-time clocks** (a lunge's progress, the time since a bite or a meal, curling into a cyst) ran on the
  last step's time, so at 0.25x they jumped every fourth frame: a grazer's lunge, which moves it up to one and a half
  radii, hopped. They run on the moment drawn (`simTime + _shownLag`, between steps), as the event effects do.

At 0.25x on the same spot (`runs/shake/pops.mjs`, scratch: a tile changing 5x its own median from one frame to the
next), 114-185 pops in 240 frames before (three runs), 45-62 after.

## Calcifying (2026-11-30)

A calcifying cell that dies where it settled may leave its skeleton as a grain of stone (lifeMain, `K.reefs`: how reefs
grow). It used to vanish in a frame and the grain appear at the stone cache's next lighting. Now the grain is marked
`CALCIFIED` in its cause bits (any reef grain's are nonzero) and for `CALCIFY_T` (1.6 s of the world's time) is drawn
in its own dedicated render pipeline (`vsCalcify` / `fsCalcify`, listed in `listMain`'s fourth `quadW` slot for the
main view and drawn culled/direct in the loupe and close-up; `vsStone` leaves the grain out till then). Keeping
calcification in its own pipeline avoids adding any registers to `fsPointLive` while allowing exact per-pixel shape
morphing: `fsCalcify` smoothly deforms the cell's exact living outline (`cellOutline`, with no cyst snap or wither
wrinkling) into the target reef grain's exact `mineralSurf` SDF across all five reef kinds (coiled foraminifer
chambers with temporary mid-morph `smin` filleting, beveled shell shard, frosted sand pebble, centric/pennate diatom
valve, and curved tapered sponge spicule). As the silhouette morphs, cytoplasmic flow stills and the darkfield
membrane and fine internal organelles shift organically from the rim inward into the grain's `boulder`-lit mineral
surface, while `liveTex` ramps smoothly to zero so `overCells` and `lensScene` hand off cleanly; neighbors' walls meet
it and ease smoothly to the stone's contact radius. It holds that stone look until the stone cache shows the grain
beneath it (`calcShown`: the oldest of the cache's last lightings drawn once the grain was old enough, as a crumbling
grain's silt is timed), then crossfades over `CALCIFY_FADE` (0.45 s) to reveal it. It leaves the living's layer (`liveTex`) within the
first eighth of its time, before its outline swells toward the grain's, so the living lie over it as over stone (a
cell crossing it had had the swelling mixed into its own light, over it). Unresolved distant sprites
(`px <= 2.8`) shift smoothly in `spriteOf`.

## Procedural interaction and death mechanics

`EVENT_WGSL` (`eventSync` + `vsEvent` / `fsEvent`) reads the observational in-view `NOTE_*` event ring in
`b.ledger` directly on the GPU (zero CPU readbacks, zero changes to simulation kernels). When an event lands,
`eventSync` writes synchronized physical lunge/recoil impulses, exact bite/strike angles, death cause,
`mealCol`, and live target tracking (`actInfo`/`actTime`/`actTarget`) into `Sway` so the cells' **own
bodies and double-walled darkfield membranes** perform the interaction natively inside `drawnPos`,
`cellColor`, and `ghostColor`. `vsEvent`/`fsEvent` draws only razor-sharp 1–2 px darkfield refractive
micro-granules (matching the cells' own internal organelles) where subcellular debris genuinely releases
into the water.

`ANIM_WGSL` holds the record and the durations; `animOf` and `ghostOf` (DRAW_WGSL) read it for the
draw. The buffer has `min(n, 2^20)` slots of `SWAY_BYTES`: only cells in view need one.

| Event | How it is seen | Drawn by |
| --- | --- | --- |
| Birth / Cytokinesis | The daughter buds out of her mother (`BIRTH_T`) with a pinching neck while the mother experiences elastic abscission recoil. Far-off birth flash stays for sprites (`BIRTH_FLASH`, 1.2). | `budGrowth`, `drawnPos`, `vsPoint`, `Sway` springs |
| New species / Abiogenesis | Mutant daughters and life sparked from silt sparkle about the rim (`NOVEL_T`); abiogenesis also coalesces fine 1–2 px refractive lipid micro-droplets inward. | `pointColor`, `fsEvent` (`EV_SPARK`) |
| Grazer bite (producer) | The grazer turns toward the producer and glides into flush membrane-to-membrane apposition (`drawnPos`), softly spreading/flattening along the contact curve (amoeboid wetting or ciliate peristaltic ripple, zero protruding snout) while the producer shows a soft turgor depression, localized cytoplasmic paling (chloroplast depletion), and slow viscous wound crumbs; a vivid producer-tinted food vacuole with a crisp vacuole rim forms inside the grazer. | `drawnPos`, `cellColor`, `Sway.mealCol`, `fsEvent` (`EV_BITE`) |
| Grazed to death | The grazer presses flush against the producer as progressive cytoplasmic clearing sweeps inward from the contact flank, draining pigment and deflating the empty membrane asymmetrically into a plant-litter husk. | `drawnPos`, `cellColor`, `ghostColor`, `fsEvent` (`EV_GRAZED`) |
| Predator kill | Larger predators perform whole-body fluid phagocytosis, flowing smoothly over and broadening around the immobilized prey (`drawnPos`, `cellColor`) as the prey condenses into a rounded sphere and becomes a glowing prey-tinted food vacuole inside the plumper predator. Smaller/swift hunters deliver a crisp contact-paralysis collision tap and elastic recoil; the prey halts, swells taut with a brief osmotic shudder, then ruptures cleanly along its plasma rim and spills slow Brownian 1–2 px darkfield organelles into viscous water. | `drawnPos`, `cellColor`, `ghostColor`, `Sway.mealCol`, `fsEvent` (`EV_KILL`) |
| Scavenger feeding | The scavenger presses its pliable body flush against the husk with soft contact molding and a gentle peristaltic ripple as fine amber detritus crumbs drift off the shrinking husk into warm amber digestive vacuoles. | `drawnPos`, `cellColor`, `spriteOf`, `fsEvent` (`EV_SCAVENGE`) |
| Meal (an animal) | It lunges and swells a little; a food vacuole tinted by `mealCol` forms at its front and drifts inward as it is digested (`GULP_T`, `DIGEST_T`). | `animScale`, `cellColor` |
| Death (starved, old) | The cell is drawn as its ghost: it stops flowing, its color drains, it darkens, shrinks and its membrane wrinkles, then it fades into its husk (`WITHER_T`). | `ghostOf`, `ghostColor` |
| Scalded / Frozen | Scalded cells form true darkfield plasma-membrane blebs herniating directly out of their own SDF rim alongside warm clumped heat coagulation; frozen deaths arrest instantly with brittle micro-faceting and icy internal granulation. | `cellColor`, `ghostColor` |
| Needle puncture | A directional rupture at the puncture point (no ring about it: the event pool spawns nothing for `EV_NEEDLE`). | `ghostColor` |
| Mother giving birth | Drawn out toward her daughter for a moment with elastic recoil. | the squash & follow-through springs |
| Cyst / waking | It curls up by degrees: its outline rounds into a disc of the same area and stops flowing, its wall doubles and its granules hold still, it grays; waking reverses it (`SLEEP_T`). A cell woken in view does not flash as a birth. | `cellOutline` (`rest`), `spriteOf` |
| Husk eaten or rotted away | It shrinks and fades into the grain of silt it leaves (`EATEN_T`). | `spriteOf` |
| Husk with no death seen (dung, or out of view) | It swells into view. | `spriteOf` |
| Stone worn away (or a spent framboid) | It cracks into a handful of shards (cells about points spread over its outline) that slump apart, tip and turn, then crumble raggedly from their rims into dust that settles and fades, the middle shard shrinking into the chip of silt it leaves (`CRUMBLE_T`). Seen from afar, the grain shrinks into silt. | `crumbleColor` |

A ghost needs the record from when the cell was alive, so a cell that died before it came into view
just shows its husk swelling in.

Stone needs no record: a grain worn away becomes silt in place, which keeps the grain's color and id (so its kind,
size and turn), the cause (7, or 13 for a framboid), whether it was reef (`CRUMB_REEF`, the role's bit, which silt has
no use for; set in `matterMain`) and its age since. The shards are drawn on that silt in the point pass. The main view
serves stone from a cache lit every half second while the world runs (docs/look.md, Stone), so a grain stays whole
there for a moment after it is gone: the engine passes the cache's last eight lightings (`View.crumble`, when each was
drawn and lit), and `crumbleAt` hides the shards while the cache still shows the grain and starts them when the cache
that let it go was lit. Grain and shards are never both drawn, nor neither. The loupe and the close-up draw stone each
frame and start at once. A grain lying under others crumbles over them (the points are drawn over all stone).

## Filming

`tools/anim/film.mjs` (with `tools/gpu-node.sh`) films the page up close in Windows Chrome from a saved
world, logging the events in view so `tools/anim/crop.mjs` can cut a strip of frames around each one;
`--hunt` jumps the camera to each fresh event and follows it (`tools/anim/hcrop.mjs`). Young worlds
(`--mature 1`, about 90 sim seconds) are full of births; a mature one has more deaths and kills. Film
at `--speed 0.25` or `0.5` to see the steps.
