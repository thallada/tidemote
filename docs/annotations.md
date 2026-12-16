# Live annotations (2026-11-03)

Notes over the world on what is happening in view, as it happens: who is hunting or grazing on whom, a species
scalding in water its own crowd has warmed while a neighbour bears it, cells stilled by the cold, a species dividing
fast or curling into cysts, a new species budding off its mother or sparking from silt. They show with the auto
camera by default (Settings → Display → Overlays → Annotations: Auto camera, Always, Off). The design study behind
them (what happens in view and how often, measured from the auto camera; the vocabulary of marks; the checks) is in
`runs/annot/` and its published page.

All of it is observational: nothing in the world reads what is written for it.

## What comes back from the GPU

Two readbacks, both the annotations' own (they never wait on, or cancel, a click's or the director's pick):

- **The ring of events** (`NOTE_*` in `src/shaders.js`), at the ledger's end between the hand's words and the heat
  deposits. The page sets `sim.watch` to the stretch of world it annotates (the view and a margin; size 0 when the
  annotations are off, as in every headless run) and `sim.watchEv` to the events it wants there. Where each event
  happens, the step that makes it writes a record (`note`, `noteSelf`, `noteBy`): what happened, the cell's kind
  and id, the doer's kind and id, both places, and the tick.

  | event | written by | doer |
  | --- | --- | --- |
  | kill, grazed (bitten to death), bite | `resolveCount`, resolving the claim | the claimant (a coarse step's grazing counts bites but names no grazer: none) |
  | scavenge (a husk eaten; `NOTE_LITTER` for litter) | `resolveCount` | the claimant |
  | birth (a mutant when the kinds differ) | `resolveCount` | the mother |
  | starved, froze (starved torpid, in the ice, or stranded at its edge), dried (stranded on the mud), old, scalded, cyst | `lifeMain` | none |
  | starved, froze, dried, woke (a cyst) | `cystStep` | none |
  | spark (life from silt), rot (a husk gone to silt) | the matter pass | none |
  | needle | `resolveCount` | none |

  Every record is the world's own act, by id: nothing is inferred from what disappeared between looks. The code
  each kind of death leaves in a husk's `info` stays as it was (starved, stranded and frozen share 1); the ring
  tells them apart. A woken cyst has a cause of its own (`WOKE`, 15), not a birth's.

- **The view** (`NOTE_WGSL`, `noteMain`), read every six frames: every living cell and husk in the stretch annotated,
  as drawn now (after the in-between of coarse steps), with its velocity, kind, cause, role, search image, fullness,
  how many tolerances its water lies from its optimum, whether it is torpid, and its two bonded partners; and the
  water's temperature and ice on 16 × 16 squares fixed in the world (`eng.noteGrid`: a power of two world units on a
  side, 7 to 14 across the view's longer side, changed with a margin as the view zooms), so a square's water and its
  mark hold still as the view moves. Past `cap` cells (16,384 up close, 3,000 for a wide view) a steady sample: those
  whose id hashes under the share that fits, a share changed only by quarter octaves and only when it must, so the
  same cells come back from look to look.

The cells the notes point at one by one are also found by id every frame (`Engine.watch`, shared with the song
marks), so a lock rides its cell as the followed cell's brackets do.

## What is told (`src/notes.js`)

Each story is found from the events and the view, every 0.35 s at most, as a candidate with a priority:

| story | when | marks |
| --- | --- | --- |
| hunt | a kill in the last 6 s whose hunter and remains both show (up close) | lock on the hunter, a KILL link to the remains, a cross; the hunter's kind's kills in view |
| graze | a grazer species has bitten one producer species 4+ times in 30 s | a census of the grazers, up close a GRAZES link on the last pair; bites, deaths |
| scavenge | a scavenger ate a carcass (up close) | lock, link to where it lay |
| newsp / spark | a mutant daughter or a spark in the last 8 s | lock (and a BUDS link from the mother); the new species' diet and comfort |
| bloom | 5+ births of one species in 20 s | census of the species |
| dormant / waking | 4+ of one species encysted or woke in 20 s | census of its cysts / its cells |
| starving | 3+ of one species starved in 20 s | crosses where they died |
| heat | 3+ of a species scalded in 30 s with a fifth of its cells too warm, or 8+ and two fifths of them past 0.8 tolerances above its optimum (from afar, one story: the species it scalds most, and only with 3+ scalded or 20+ and three fifths of it too warm: among thousands of cells some species is nearly always too warm somewhere, and the water's warmth was the story from afar far more often than any other) | a hatched shape about its too-warm cells (from afar, the isotherm of what it bears) and squares on them, crosses on the scalded, its comfort band against the water's warmth, the gauge; beside it the most numerous species in the same water that bears it |
| cold | 30% of the living in view torpid, or 3+ froze | rings on the torpid, the share stilled, the water and its ice; the species still active |
| drying | 3+ dried on the mud in 20 s | crosses |
| body | an organism of 6+ cells bonded together (each cell's bonded partners, from the view; union–find once a look) | its cells, brackets about it with its size measured above them; its form (filament, mat, colony, cluster) |
| swim | a body of 3+ cells moving half a body length a second or more | as a body, and its heading as an arrow and where it has been as a dotted trail |
| stalk | a hunter heading (within 45°) for the nearest cell of the species it last ate, within 1.5 units (up close) | lock on the hunter, a dashed line to its quarry with the distance between them, brackets on the quarry |
| web | 3+ eaten–eater pairs among 3+ species in 30 s (not on a phone; when no label holds its corner) | a panel: the species by trophic level (three a level at most, ordered under their eaters so the arrows cross least), each a tag with its glyph in the species' own color, its genus over its epithet, and how much it ate and was eaten; a curved arrow from each eaten to its eater, as thick as its share (kills in hot). Steadied (`steadyWeb`): a species joins once it has been in the web 3 s on end, one gone from it is held 8 s (1.5 s once under a third of those shown remain: another scene), each fading and opening in or out as its arrows draw out or back, the rest gliding to their places and the panel to its height |
| clump | the biggest dense clump in view (its squares on a world lattice, about 24 across the view, each 3× the view's mean, every square counted; compact, filling 55% of the box about it; a fifth of the view at most; 2.5× as dense as a ring of squares about it) of 3+ species each a twentieth of it (2.5+ in effect) | its outline about the cells it was found with (all of them, a steady sample past 1,500), built afresh at each look and riding with them; how many species, cells and how far across; a table of its species (glyph, name, share) and a bar in their colors; why it may hold together: its cells bonded into mats, grazers biting its producers there, hunters among them, births there (a nursery), the current flowing in toward it, its cells holding still while the rest drift. Told as found, held 12 s |
| balance | the species in view with the most births and deaths in 30 s (12+) | census; born against died by cause as a split bar; THRIVING, DECLINING or TURNOVER |
| genus | 3+ species of one genus in view | each sister its own glyph; their names |
| old | 3+ of one species died of age in 20 s | crosses where they died |
| rot | 12+ husks rotted to silt in 30 s, 10+ in view | rings on the husks; sparks from silt, if any |
| current | the water across the view moving 0.05 units a second or more | lines of flow from seeds fixed in the world, chevrons running along them (each traced along the water's velocity for a fixed time, so as long as the water there is fast, and cut where it would turn hard: never a hook or a curl); speed and heading |
| scavenging | a species that ate 4+ husks in 30 s | census of the scavengers; crosses where they ate |
| sprint | the fastest cell in view, 4× the median speed and 0.25 units a second (about 15 µm/s) or more | lock, its heading, a trail of where it has been; how much faster than most |
| beat | the biggest body in view whose beat plainly moves it: a tree or a body with tails of a species with a beat (a packed body without tails holds still whatever its beat gene), its cells moving about the body at 0.25 units a second or more, root mean square (`sway`, from the view's velocities: cells that do not beat jostle under 0.15 in nineteen bodies of twenty, beating trees reach 0.3–0.37 in half of theirs) | brackets and its size; its beat as an oscillograph at the genome's rate; whether it swims or beats in place, tail or not |
| light | the view's light (the cells' own `lightAt`, from the page) reaching 1.25× its mean, with the producers crowded in the brightest (1.5× their share of the water) or half of those in the dim heading up its slope | the brightest water, hatched in sunlight's yellow; the producers' share there; how many seek it |
| shelter | prey crowding among stone (squares with 6+ grains, counted by the scan: `NOTE_STONE`), 1.5× as dense as in the open, with hunters about (up close) | the stone's patches dashed; rings on the cells among them; kills there against the water's share |
| range | a species with a quarter of the living in view | its range (where it is thickest) in its own color, riding with its cells |
| front | the two most numerous, each 15%+, holding ground side by side: squares each holds most bordering one another, and where each is thick (past 0.3 of its peak square) overlapping over no more than a third of the smaller (two crowds mixed through each other are not a meeting) | both ranges in their colors, each riding with its cells; a table of the two |
| barren | a quarter of the view or more nearly empty (a tenth of the view's mean or less a square), and one rounded piece of it 15% of the view or more (`barrenShape`, below) | that piece dotted; what it lacks (ice, stone, light, warmth, or nothing yet settled) |
| deaths | 30+ deaths in 30 s, half in a fifth of the view or less | where they died, hatched; of what |
| stranded | 5+ living cells on dry ground (the scan's flag: the water's level below the floor there, as `pondWith` has it) | a sandy shape about them, rings on them; how many rest as cysts; how many dried |
| frozen | 5+ torpid cells where the water has frozen (its squares' ice past half), two squares or more iced | the ice hatched, rings on the cells in it; how many froze |
| shade | 8+ producers in duckweed's shade (the page's `duckShade` past 0.4) | the shade's shape, hatched in moss green; how much light the fronds take; how much less fed the shaded are |
| rain | a raindrop fallen in view in the last moment and a half (`eng.drops`) | its ring wave as rings spreading from where it fell; how many fell in 30 s |
| rich | the richest water: the squares with the most species (of those with 8+ cells), 5+ and 1.6× a typical square's, in a fifth of the view or less | an outline about the cells found living there, riding with them as a community's does, told as found (the squares' own counts, in a sampled view, jumped from look to look, and their contour wandered over the view), dashed in cyan; how many species there, in a typical square and in view; the commonest there |
| migrate | a species on the move: 20+ swimmers (its genome's swim past 0.1) heading one way together, against the water (each cell's motion less the current's share that carries it, its `advect`: 0.04 units a second or more, aligned half or better) | its range riding with its cells, an arrow the way they head; its speed, heading, with, across or against the current |
| hunters | the hunters' ground: 15+ predators in view, half of them in a quarter of the view or less, 1.4× as thick among the rest there as across the view | an outline about the predators found gathered there, riding with them, told as found, dashed in hot; the share of the predators, how much thicker, kills there in 30 s, the commonest hunter |

Barren water's shape (`barrenShape` in `src/notes.js`, tested) is not drawn from the view's sixteen squares across,
whose contour was a sliver wherever a single row of squares lay empty between two crowds, a staircase about an empty
corner, several pieces for a few scattered empty squares, and too empty along the view's edge, where squares are seen
only in part. On a lattice four to a square over the stretch scanned, the living are counted and spread over about a
square (past the scan's edge, as the nearest point seen), empty where that falls under `BARREN_FEW` (0.3) of the view's
mean; the empty is then opened (pared back by `BARREN_OPEN` (0.9) of a square and grown back as far, by distance
transforms), so a gap narrower than about two squares is gone and every outward corner is round; only the largest piece
is kept, and holes in it under `BARREN_HOLE` (3) squares (a few cells adrift) are filled. The note carries the distance
field, and the view contours it as it does the water's own (`shapeLoops`).
A read that holds only part of the cells its sample kept (the scan's word 1, kept, past what was written) is not
looked at (`Notes.ingest`), though its events are: just after the camera jumps (a cut, a zoom out) the sample's share
is still the last view's, more pass it than the read holds, and those it holds are the first the GPU came to, in a band
across the view (the particles are kept in order of place), so the rest read as empty and barren water was told, and
kept as found, over a crowd. The next read, at the share fitted to the new view, is whole.


Every stretch of the view (the light, shelter, a range, a front, barren water, a killing ground, the richest water, a
species on the move, the hunters' ground) is told as first found, as a community is (`lock`): its figures, and the
cells or squares its shape is drawn from, kept for as long as it is told. A shape of a sampled view's counts by square,
or of a species' cells as the view pans over more of them, found afresh at each look, jumped and wandered with the
sample; kept, a shape about cells rides with those same cells (a range or a front: up to 3,000 of each species' cells
in view, by id hash) and one of the water's squares holds still in the world. The water's own physical fields (its
warmth, ice, duckweed's shade) are smooth enough to follow live.

By zoom: from 50 CSS px a world unit, cells are pointed at one by one; below 18 the view is wide and tells only the
whole view's stories (heat, as one story for the water; cold, drying, current, community, light, range, front, barren,
killing grounds, the richest water, a species on the move, the hunters' ground), drawn on the grid's squares, with only those events written to the ring (its
bites and births would crowd it; its deaths are written, for its killing grounds). Past 4× speed a single moment (a kill, a spark) passes too fast to follow and is
not told.

The budget (`TUNE`, real seconds, so a note reads the same at any speed): at most two notes at once (one on a phone or
in a wide view), told one after another rather than together, one arriving at a time 6 s apart, each held at least 6 s and at most 16 (a single moment 9);
the same story not again within 60 s nor the same kind within 30. A much stronger story may take the place of the
weakest that has been read. The design study measured 4.3–8.6 new notes a minute with rules like these.

A kind of story told in the last three minutes counts against another of its kind (its score divided by 1 + 1 for
each), and a kind not told in that time counts a quarter more, so the view's other stories get their turn (from afar,
before, one story in two could be the water's warmth).

So that nothing shows only to vanish: while the view is panned or zoomed, a note may begin if what it points at will
still show two seconds on, with the cells' own motion and the camera's (its eased velocity; zooming in, only cells in
the view's middle half); while the auto camera flies to its next shot, only
a note about cells that show now and will show well inside where it goes (`ctx.dest`, the shot's target), and those
already up about such cells stay with it, the rest fading as it leaves; nor with
less than 7 s of the shot left (a single moment too: its least, and a moment more, so the camera does not leave
before it has been read); a story must have held 0.7 s (a single moment is told at
once); what it points at must lie well inside the view (90 px or 12% of it in from the edges) and, at the pace its
cells move, still be in view two seconds on. The auto camera setting off for another shot takes the notes with it,
fading (slowly, over 1.2 s, when it has been up less than 6 s). Once shown, a note stays at least 6 s whatever
becomes of what it marks: a note whose cell has left the view keeps its label where it was last seen in the world
(its marks and leader gone) until then, and goes after 0.6 s more; one whose label has found no room goes after 0.6 s.
The same kind of story about the same species (another of its cells, another pair it grazes) waits 60 s. A note
keeps whom it is about: as its story is found again, its figures follow it, but the cells it points at (its doer,
its quarry, the cell it hangs on, a body's members) stay as first told while they live, and it keeps the zoom band it
was found in. Zooming out ends a cell's note only well past the wide step (three quarters of it). `notes.debug()`
counts what was shown, how long, and why any went within 2.5 s.

### Ideas not built yet

Heat-makers keeping a colony warm in a cold snap (their genome's thermogenesis against the water); a species' fullness
(the view reads it: how many are ready to divide); an invader (a species new to this stretch of the world); a tree's growth tip; cells fleeing a hunter into
stone (the mind's flight, from `mindMain`, for the cells in view); the hand's own acts (the needle's cuts, the
pipette's draws); the song (cells that sing in view, from the listening scan); from afar, a species' range moving
(its middle over a minute).

## How it is drawn (`src/noteview.js`)

Into the world's own frame by WebGPU (`src/gpunotes.js`, below), so a film keeps it. In the manner of a drone's HUD (GMUNK's
Oblivion work): two hues, a pale cyan-white for structure and the second party and a red-orange for the subject,
danger and a kill (a cold cyan for the cold); hairline rules with end ticks; thin hero numerals; tracked
micro-labels in Saira; 45° leaders onto level shelves; stepped, hatched hazard zones; reticles; text that types
itself on. State is told by form: a filled tag, hatching, a hollow or dashed mark.

- **lock**: brackets close in on a cell; a ring ticked at 90° spins in.
- **link**: a bowed line from the doer, chevrons running toward the other, a cross tick, its verb in a filled tag.
- **census**: a glyph on each cell of a species in view, ticked on in a sweep (plus a member, dashed ring dormant or
  torpid, square too warm, cross dead).
- **shape**: a stretch of the world (a crowd, the water too warm, ice, light, stone, shade, a range) as smooth loops
  where its field crosses a level (`src/contour.js`); hatched for a danger, its hatching riding the world as it
  pans but one size on screen at every zoom (an 8 px tile; scaled with the view, its lines closed to a faint moiré from
  afar).
- **label**: a tag or eyebrow, a rule, a hero numeral and the name it counts, data lines, a comfort band with the
  reading.
- **gauge**: the water on an arc against a species' comfort band.
- The frame: corner marks, the shot's mode at the top, CELLS IN VIEW (the species in view by numbers, those the notes
  speak of in hot) and a key to the glyphs on screen. With the annotations, the auto camera's subject's nameplate
  carries its diet, body and comfort.

Labels are placed around their anchors away from the panels, each other, their leaders, the links' verbs, the locks'
rings and the marks. Marks keep out from under the frame's panels.

### Steadiness

The marks ride the scene as what they mark does, however the auto camera pans and zooms (`STEADY` in
`src/noteview.js`):

- A cell's mark follows it by id. A new look's place for it is compared with the last carried to the same moment,
  and the difference eased out over 0.12 s, so a mark never jumps when a readback lands. A cell joining a census
  fades in and one leaving fades out (0.25 s); past a census's cap the sample is by id hash, its share changed only by
  quarter octaves, so the same cells stay marked.
- A stretch of the world is an organic shape (`src/contour.js`: marching squares, then Chaikin's corner cutting): the
  loops where a field crosses a level, fixed in the world, drawn each frame where the view shows them (and, as drawn,
  as a curve through their points, a centripetal Catmull-Rom spline, `rounded` in `src/noteview.js`: a shape traced
  on a coarse lattice, or simplified, and seen up close would otherwise turn at corners between straight runs; done
  once a trace, not every frame, and only where a run is `SMOOTH_RUN` px or more and the loop turns at its ends (the
  trace simplified a little more first, the spline giving back its curve), with as many
  points as keep the curve within `SMOOTH_DEV` px of its chords and turning `SMOOTH_TURN` at most at each). Two notes' areas never overlap: where one would lie over an older note's
  (`areaClashes`, measured on the screen four times a second), the newer gives way as a label with no room does,
  never shown or, once it has been read, hidden, and so its note ended. Every one morphs
  (`src/morph.js`): each look's field is only a target, normalized so its level is 0 and its background -1, and the
  field drawn follows it through two exponential stages (0.35 s each, a critically damped follow) and is contoured
  afresh every frame. So a shape grows, shrinks, splits and joins continuously however noisy its looks: an island is
  born a point and swells, one that goes shrinks away, a square flickering about the level from look to look is
  averaged into a steady edge, and a new level or scale (the light's halfway, a crowd's peak) eases rather than jumps.
  When the view's squares go an octave coarser or finer, or a crowd's radius changes, what is shown is resampled onto
  the new lattice and carries on. (Before, the water's own shapes were contoured afresh at each look and so jumped six
  times a second, and a crowd's eased field was contoured only at looks, in steps; the heat isotherm was cut on and
  off at once where it covered 70% of the view, now faded with a margin.) Film them with `tools/notes-clip.mjs`
  (every frame on the tool's own clock; `--types heat,light,...` to tell only those). Every shape runs to the screen's edge: marks are clipped to the whole
  screen but the side panels that cover the world (`markArea` in `src/main.js`; the rail and dock are see-through and a
  film has neither, so clipping to the open area left a straight cut short of the edge), the shapes read from the view's
  squares (a killing ground) reach one square past them, each taking the value of the square inward of
  it, and any edge that comes within 28 px of the screen's edge is carried out past it (`edgeward`: each screen
  coordinate mapped monotonically, unchanged from 68 px in), since what is read of the world ends a little past the
  screen and a crowd's or a dense square's edge would otherwise close just short of it. In a storm's sea, which bends the view, every
  point of a shape is bent by the water where it lies (`F.bend`, `eng.seaShift`), as each cell's mark is, rather than
  the whole shape by the bend at the camera's reference point; and a shape riding with a crowd is carried by the
  current averaged over a dozen of its cells spread through it (`spread` in `ride`, `noteProject`), not by the wave at
  its middle alone, which swung the whole shape rigidly, out of step with and further than the cells under it. Water too warm
  is the isotherm of the view's squares' warmth at what a species bears (from afar) or a soft shape about its too-warm
  cells (up close: each spreads a bump on a lattice fixed in the world, the field eased from look to look so the shape
  changes as the crowd does, never at a jump); ice, light, stone, a killing ground are the contours of their squares'
  fields. A shape about cells (a scalding species' ground, the stranded, a community, a range and the two of a front)
  rides with them as their marks do: it is built afresh at each look from where its cells are then (past 1,500 of them
  a steady sample by id hash, so a big crowd is outlined whole) about an origin carried along with them (their mean
  motion and the current, through `F.project`, the carrying the marks and the page's brackets have) and drawn each
  frame about where that origin is now, so it never trails its cells however fast they or the camera move, and what
  the carrying got wrong since the last look the next puts right; its shape eases as the crowd changes, in that moving
  frame (`ride`). (A community's outline was once drawn as found and carried on alone: it drifted off its cells and
  kept a shape they had left; a range's was fixed in the world until the view's squares changed.) Squares
  out of view count as outside, a finite way below the level, so no edge runs along a row of square middles; and a
  square counts only where it lies on the camera's side of the world's wrap, never again as its repeat when the grid
  is wider than the world (else from afar one stretch was outlined two or three times over). Hatching rides
  the world as it pans.
- A label hangs on one cell of its group, chosen once and kept: found every frame by its id (`n.pins`, with
  `Engine.watch`) wherever the group's sample goes; another only when that cell is gone altogether. When it leaves the
  view, the note ends rather than hopping to another cell. Its place is chosen once, when it first shows (the best
  about where that cell shows, clear of text and the panels), and there it holds still on the screen, as a HUD's
  callout does: its leader reaches to the cell as the cell, or the camera, moves, meeting the label at whichever end
  faces it, so the words can be read. Once the cell has gone from beside it (12% of the view's shorter side, 60–140 px,
  from where the label would sit about it: a pan, or the cell's own way) the label glides after it (eased over 0.45 s)
  until it is beside it again, then holds once more: so it is always in its cell's neighborhood. (It used to hold until
  its leader ran past a third of the view and then come only that close, slowly, so under the auto camera's pans a
  label sat across the view from what it pointed at.) Should its place come to be covered (a newer label, the
  caption), it looks again about its cell for a clear place and glides there rather than hiding. It always keeps
  inside the view and never jumps. A label on a stretch of the water (a killing ground, the richest water, barren
  water) hangs on a point of its outline; once the view has left that point behind, on the outline's point nearest it
  that still shows, so the leader never runs off the view's edge; the current's, on a seed nearest where the last was.
  Zoomed out past the world's size, the world repeats across the view and so does every cell: a label keeps to the
  repeat of its cell nearest it that shows (and the view's own reference point at its repeat nearest the label), so as
  a cell's place comes round the wrap its leader never reaches across the view to another repeat, and a label is
  never eased the long way round the world. A cell gone far at once (out of the view's edge, its repeat on the other
  side; another cell) is met by the label fading out and in again beside it rather than sliding across the view. A
  swimmer's or a sprinter's trail is laid back from where it is a step at a time, each the short way round the wrap.
  The areas (each draw `zone` marks) lie under the auto camera's caption rather than being clipped at its box, which
  changes size from shot to shot and was kept a while after one caption went (a shape cut to the last box looked
  broken); the other marks still keep from under it, and every mark from under the panels that are plates.
  At any zoom, a cell off the screen is taken at its repeat nearest the label: a cell left behind by a pan comes round
  the wrap when it passes the far side of the world from the camera, and its place as the label eased it (in the
  frame's own reference, unwrapped) stayed on the near side, so the label sat at one edge and its leader ran to the
  other repeat, straight across the view. A label hung on a cell (`hang`) lets go of one that has left the screen for
  one of its group that shows, and no leader longer than `LEADER_MAX` (0.6) of the view's shorter side is drawn
  (counted as `longLeader` in the audit). A label whose cell has gone more than a quarter of the view past the screen's edge (the camera
  flying on: the label held in the view was pinned at the edge, its leader stretching after the cell for as long as
  the note's least, up to 6 s) goes once it has been read a moment and a half, its note with it, and never begins so.
- A stretch of the world comes in and goes by `REVEAL` in `src/noteview.js` (over 0.5 s in from when it is first
  drawn, not when its note began, so a shape that waits on its cells or its label on room still comes in whole; the
  same 0.5 s out, within its note's 0.9 s exit): by default `grow`, each patch of the shape (its loops within `SONAR_GAP` px of one another, a
  hole with the loop around it) growing out from its middle and drawing back into it as its note ends, its hatching
  fixed to the world throughout; a crowd's shape (scalding, a range, the richest water, ...: one that rides its cells)
  instead grows out of and shrinks back into each of its own cells, its field traced again with every cell's bump
  narrowed (`crowdShrunk`), so it parts around them rather than shrinking toward one middle. The others: `sonar` (a ring for each patch sweeping out from the note's anchor, at
  most `SONAR_MAX`), `scan` (a scanline running down it from its top) and `trace` (its outline drawn on from its top
  behind a bright head); `fade` as before. Going out, it withdraws at full strength and fades only at the last.
  `noteView.reveal(mode)` switches it.
- A note's marks show only as its label does (never a zone or a line with nothing to say why); a label's plate is
  dark (80%), fades in as its text types on, and its corners are ticked (the auto camera's caption, `.caption` in
  `src/page.css`, sits on the same plate). A label with no room when it first would show waits hidden (its marks
  too), so it never shows only to vanish; once shown it stays at least 6 s even if something comes to cover it; after
  that, covered, it hides for good and its note ends: nothing blinks on and off. The audit counts any label readable
  for under 1.5 s (`blinks`, with what it said): there should be none.
- The loupe magnifies the marks with the world: the marks under it are drawn again within its circle, their places
  mapped as it maps the view (about its middle, by its magnification: `mp` in `src/noteview.js`) and cell-sized marks
  (locks, glyphs, a raindrop's rings) grown with it, while the unmagnified ones under it are left out; a leader to a
  cell under it reaches the cell where the loupe shows it, and one to a cell the loupe does not show passes under it. Labels are never hidden by it (a new one is set clear of it
  if it can be). The second pass draws only the marks, only while the loupe shows.
- Once a label can be read it stays readable at least 1.6 s whatever becomes of its note (the notes keep a note so
  read until then), so nothing blinks.
- No two pieces of text overlap: anything that is text (labels, the frame's panels, the links' verbs, the page's
  caption and nameplate) is a hard obstacle, and a label with no free place fades out until one frees. A link's verb
  under the page's text, a panel or another verb fades out until it is clear; the marks keep out from under the
  page's caption and nameplate as from under the panels. Inside a
  label each row keeps its own band; a comfort band's two ends spread apart when the band is narrow, on the bar and on
  the gauge; a numeral types itself on in digits, keeping its width; the key's and the roster's lines are fitted to
  their widths. Text widths are measured again once the page's face has loaded.
- The roster's numbers change every 0.6 s, its bars ease, and a species passes the one above it only with 15% more.

## Checking

`node --test test/notes.test.js` (the ring's wrap, the view's columns, each story, the budget).
`tools/gpu-node.sh tools/notes-live.mjs --out runs/notes/NAME --warm 60 --secs 180` films the auto camera with
the interface showing and logs what the notes held and what they cost (`__tidemote.notes.debug()`: ms spent reading,
finding and drawing; events the ring overwrote before they were read). With `--audit` it also measures, every frame
(`src/noteaudit.js`, `__tidemote.noteView.audit()`), how steadily the marks ride the scene (the second difference of
each anchor's, label's, glyph's and zone corner's screen place from frame to frame, against a fixed world point's, the
camera's own; a label's on the screen, where it is meant to hold still), how far a shape about cells (a community, a
range, a front, the stranded, a scalding species' ground) had come to lie from them by the time a new look found them
(`offset`, px: the middle of its outline as drawn against its cells' middle, by note type), and every pair of text
boxes that overlap, with examples, into `audit.json`; `--when TYPE` takes a screenshot whenever a note of that type shows; `--frames` the
time between frames as drawn and the browser's long tasks, into `frames.json` (`--notes 0` to compare with them off);
the audit's `blinks` should be none.

## What it costs

### Drawn by WebGPU (`src/gpunotes.js`, 2026-11-18)

Drawn on the overlay canvas, the notes held up the world's frames. Chrome rasterizes a 2D canvas on its GPU process's
main thread, which also runs WebGPU's commands, and the overlay was cleared and drawn whole every frame: a 2M world on
an RTX 4070 Ti, held still at 87 pixels a unit with the notes on, kept that thread busy 915-963 ms a second (179 with
them off), almost all of it `DoRasterCHROMIUM` replaying the canvas's drawing (about 16 ms a frame), and its frames ran
late with the GPU's own passes idle half the frame (runs/perf/fps20). Under the auto camera, 8 minutes each way: none
of 240 two-second windows over 15% late with the notes off, 27 with them on. The text's halos (`strokeText`, each
glyph's outline stroked) cost most, then dashes, arcs and the hatch; fewer glyphs, glyphs stamped from sprites (0.4 ms
each from an OffscreenCanvas) and halos as offset fills did not help, or could not be told from the noise.

So `noteview.js` draws on `NoteCanvas`, a stand-in for the part of a 2D context it uses (paths with arcs, strokes and
fills, dashes, even-odd clips, save/restore and transforms, a hatch, text with letter spacing), which records each
frame's drawing and draws it over the composite in one render pass (`Engine.frame`, before the frosted glass):
strokes as antialiased capsules a segment and a whole circle as one ring (a census of 400 dormant rings: 900 instances,
not 15,000), each stroke at a depth of its own so its overlapping segments never blend twice; an axis-aligned rectangle
as a quad, a convex shape as triangles, anything else even-odd by stencil-then-cover; the hatch worked out per pixel;
text from a glyph atlas, each glyph rasterized once by the browser with its fill and its 3 px halo in two channels and
laid out by the browser's own measures, on whole pixels; clips as their rectangles and circles, tested per pixel. The
notes are drawn with the frame's own camera and moment, not the last finished frame's, so they no longer trail it, and
the overlay canvas, with only the brackets and the scale left on it, is drawn again only when they change. Measured
on the same pinned notes (`notes.pinned`, bench `pinNotes`; a still view's notes otherwise turn over and no two runs
see the same scene), alternating on one page, 30 s each: WebGPU 0 of 45 windows over 15% late, mean 1.09 of the
frame (1.08 with the notes off); the canvas 23 of 45, mean 1.13-1.24; the GPU process's main thread 189 ms a second
against 915. The drawing's JS is about the canvas's (150 ms a second for 400 rings). Check changes with
`test/gpunotes.test.js` and bench `shots` (screenshots of a paused frame after measuring).

### Before

Smoothness is the first rule: the annotations must never make the world stutter. A look at the view runs a step a
frame (a generator: the tallies, the core stories, bodies, stalking, the web and balance, scavengers and the fastest,
the water's own, the community, the rest), so no frame carries all of it; events are tallied by number; the view's
columns come from three pooled sets and its ids go into an open-addressed table in typed arrays (`IdIndex`), so
reading ten views a second makes nothing for the collector; a body keeps its key by a map of its cells (linear, not a
body against each); the stalker looks only at the kinds some hunter last ate; the ring keeps about 150 bites a sim
second at most (each counting for those left out); the readback is copied into one kept buffer; a shape about a crowd
is built from 1,500 of its cells at most, its bumps summed in a typed array (a front's two ranges and a range from 2,800
cells: about 2 ms on the frame a look lands, 99th percentile, in a synthetic scene under Node; a map per point took 7). Measured with
`notes-live.mjs --frames` (the time between frames as drawn, the browser's long tasks) and `notes.debug().worst` (the
longest single call of each part): before, 13 long tasks of about 80 ms in 150 s and frames to 131 ms; after, none,
the longest frame 29–40 ms (as with the annotations off, 17–34), the longest step of a look 6 ms.


Measured 2026-11-03 on an RTX 4070 Ti (Windows Chrome): the step's passes with the ring's writes in them against the
build before (`tools/perf/plans/step.json`, two runs each): `lifeMain` 1.70–1.96 ms before and 1.92–1.98 after on a
1M world, 5.75 and 5.71–5.75 on 4M; `resolveCount` 0.19 both: within the runs' own spread. Nothing is written while
the annotations are off (`sim.watch` empty). With them on, a 131k world under the auto camera at 1× kept its 73 fps;
the page spends about 0.2 ms a frame reading the readbacks and finding stories, and 0.6–0.8 ms drawing with notes up (`__tidemote.notes.debug().ms`, by part). Ring overflow (`lost`) stayed at 0 through 1×, 4× and 16× once the bite share settled.
