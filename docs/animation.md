# Cell events, animated

Up close, the moments that change a cell used to happen in a single frame: a newborn appeared at full
size beside its mother with a bright flash, a dying cell swapped for its husk, a cyst switched to gray,
an eaten husk vanished. They are now drawn as short animations. All of it is observational: the
ecology is untouched (nothing here is read by `lifeMain` or `resolveCount`).

## How it works

`contactGather` (INBOND_WGSL) keeps a `SWAY_BYTES` (96-byte) observational record per living cell in view,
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
  - `look`: its kind and role, whether it was seen born, whether it was born a new species, and the
    angle of the last bite or fatal strike (`biteAt`/`strikeAt`).
  - `fed`: its fullness, eased (so giving birth or being bitten dims it smoothly), and its raw energy,
    to see the next jump.
  - `shift`: a newborn's offset toward its mother.
  - `ev`: sim seconds since it was bitten and since it ate.
  - `sleep`: how far it has curled up into a cyst, and the bite's size.
  - `mealCol`: the last prey or producer color ingested, tinting internal phagosome vacuoles.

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
- **Metachronal cilia:** peripheral cilia in `cellColor` modulate beat amplitude and wave speed with
  swimming pace, turning, and thermal torpor.

## Procedural interaction and death FX

`EVENT_WGSL` (`eventSync` + `vsEvent` / `fsEvent`) reads the observational in-view `NOTE_*` event ring in
`b.ledger` directly on the GPU into a 256-slot active FX pool (with zero CPU readbacks and no changes to
simulation kernels). When an interaction lands, `eventSync` injects synchronized lunge/recoil impulses,
exact bite/strike angles, death cause, and ingested `mealCol` into `Sway`, while `vsEvent`/`fsEvent` draws
high-contrast darkfield overlays for resolved views:

`ANIM_WGSL` holds the record and the durations; `animOf` and `ghostOf` (DRAW_WGSL) read it for the
draw. The buffer has `min(n, 2^20)` slots of `SWAY_BYTES`: only cells in view need one.

| Event | How it is seen | Drawn by |
| --- | --- | --- |
| Birth / Cytokinesis | The daughter buds out of her mother (`BIRTH_T`) with a pinching neck, cytoplasmic streaming droplets across the division bridge, and an abscission glint on separation. Far-off birth flash stays for sprites (`BIRTH_FLASH`, 1.2). | `budGrowth`, `drawnPos`, `vsPoint`, `fsEvent` (`EV_BIRTH`) |
| New species / Abiogenesis | Mutant daughters and life sparked from silt sparkle about the rim (`NOVEL_T`); abiogenesis also coalesces faint lipid vesicles from the surrounding silt. | `pointColor`, `fsEvent` (`EV_ABIO`) |
| Grazer bite (producer) | A pinched-neck translucent oral hood extends from grazer to producer, pulling producer-colored morsels from a healing notch (`BITE_T`) while the producer flinches and the grazer's vacuole takes on its hue. | `cellColor`, `fsEvent` (`EV_BITE`), `Sway.mealCol` |
| Grazed to death | Wider oral pouch pulls cytoplasmic wisps out of the producer as its ghost collapses asymmetrically toward the bite side. | `ghostOf`, `ghostColor`, `fsEvent` (`EV_GRAZED`) |
| Predator kill | Larger predators extend asymmetric undulating phagocytic pseudopods around the prey; smaller/piercing hunters strike with a curved lytic filament and cytoplasm siphon. The prey bursts directionally along the strike angle (`BURST_T`) with torn-membrane wisps while the predator digests a prey-colored phagosome. | `ghostOf`, `ghostColor`, `fsEvent` (`EV_KILL`), `Sway.mealCol` |
| Scavenger feeding | Fine branching feeding tendrils reach onto the husk, stripping glowing amber detritus shreds inward as the husk shrinks (`EATEN_T`). | `spriteOf`, `fsEvent` (`EV_SCAVENGE`) |
| Meal (an animal) | It lunges and swells a little; a food vacuole tinted by `mealCol` forms at its front and drifts inward as it is digested (`GULP_T`, `DIGEST_T`). | `animScale`, `cellColor` |
| Death (starved, old) | The cell is drawn as its ghost: it stops flowing, its color drains, it darkens, shrinks and its membrane wrinkles, then it fades into its husk (`WITHER_T`). | `ghostOf`, `ghostColor` |
| Scalded / Frozen | Scalded cells coagulate warmly and shed translucent darkfield thermal bleb blisters; frozen deaths arrest in crisp cyan vitrification with frost needles. | `ghostColor`, `fsEvent` (`EV_SCALDED`, `EV_FROZEN`) |
| Needle puncture | Radial shock ripple and directional rupture at the puncture point. | `ghostColor`, `fsEvent` (`EV_NEEDLE`) |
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
