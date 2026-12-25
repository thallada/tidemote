# The soundtrack

The soundtrack is on by default and is the sound of what is in view. **M** (or the Sound button in the dock)
turns it off and on, and Settings → Audio sets the volume; both are remembered. Browsers only
play audio after a click or key press, so the new world waits, held still, behind the opening menu
until one (Begin, or a click or key anywhere): its first moments are seen and heard.

Every few frames a read-only GPU pass (`LISTEN_WGSL`) looks at the camera's rectangle. A
particle's age restarts at each change of state and its info bits say why, so the pass finds every birth, mutation, spark of abiogenesis, death (starved, old age or
killed), grazing or scavenging bite and cell waking from a cyst since the last scan, with its exact time and
place, and it samples the living cells in view. Each living cell sings: now and then it comes in on
its species' song, more often when it moves. Events are accents: a birth rings, a kill bites,
grazing drips, a dying cell falls, a waking cell stirs (a soft breath rising onto its species' note,
a few a second at most when rain wakes the resting bank), and movement rustles.

## Species songs

Every species has its own song, a motif read from its genome (`src/audio/motif.js`), and different
parts of the genome shape different parts of it:

- **Identity.** The α cell type's surface signature (the genes that decide who sticks to and eats
  whom) picks each interval of the line, so relatives sound related.
- **Character.** How the species lives sets the rhythm, tempo, range, intervals, articulation and
  cadence. A fast hunter pounces: a held note, then a quick clipped run of leaps, ending in the
  air, sometimes slipping in a chromatic approach note. A drifting alga sways through long tied
  notes, the thirds of a broken chord, and comes home. Grazers gallop on repeated notes,
  scavengers skitter downward between rests. The rhythm comes from a library of figures, chosen by
  the species' character in coarse steps (so a lineage keeps its rhythm while it drifts) and among
  the closest by its shape gene.
- **Development.** Receptor genes switch transformations of the theme on and off, as a composer
  develops one: inversion, retrograde, displacement, an answering phrase (a step away, upside down,
  echoed an octave up, or held), a grace note. A mutation that crosses one is heard as the parent's
  tune turned upside down, reversed or answered; most mutations move a note or two.
- **Voice.** The archetype picks the instrument family and register, the color the instrument
  (among them a plucked string, a port of SuperCollider's `Pluck`). A bonded colony's β cells sing a
  second voice under the first: a third, fifth, sixth or octave below.

Degrees follow SuperCollider's `degreeToKey`, so `2.9` is the third degree lowered a semitone.

The crowd sings it in time: a cell that sings comes in on the motif's next note, in its rhythm, so
the cells in view assemble the phrase between them. A schooling species keeps one clock and sings in
unison; the others each keep their own and the phrase goes round in canon. Where only a few cells are
heard each sings a longer stretch, so a handful still carries the whole song, and cells coming in on
the same note sing it as one louder note.

The specimen panel shows the song: a piano roll whose notes light as the species sings them (in the
world or from **Play**, which plays it alone while everything else steps back), a description, and
how it differs from its nearest thriving ancestor's song, drawn faintly behind. Each song also has a
sigil, drawn as the organism that sings it: one cell per note in the shape and color of the cell type
that sings it, sized by the note's length and turned by its pitch, packed in the order they sing as a
colony grows and bonded only if the species bonds (the species' emblem in the Lab's species list and the specimen panel;
`tools/sigil-gallery.mjs` shows them beside each species as the sim draws it). **Settings → Display → Song marks** spreads
a faint ring from each cell as it sings: for the picked species (the default), every species, or none.
Like the followed cell's brackets, each mark sits on its cell: the cells about to sing are found by id
on the GPU every frame (`WATCH_WGSL`, observational).

Picking a species (a cell of it, or the species itself) greets it: its song plays once, close and
clear, while the rest of the field steps back, then its cells ease back into the mix over a few
seconds, as do a Lab highlight's. After that the soundtrack is what it would be without the pick: the
listening scan samples the picked species' cells in full (for the song marks and the panel), and the
field weights them back to their real share.

**Settings → Audio** also mixes it (`src/audio/mix.js`): the level of each layer (Music, Cells, Water, Tools),
the room's Space (the reverb's size and share) and Tone (warm to bright), and whether it fades out or keeps
playing while the page is hidden. The default mix renders exactly what no mix would. A layer set to Off fades
out as any change of level does and, once nothing of it is left (its gain under 1e-60, about 11 s), costs next to
nothing: its notes are not begun (so they no longer crowd out the other layers' either) and its held voices (the sea,
the drone, the swarm) rest, only their glides going on, so turned up again it returns where the water is by then,
with the notes that begin from there.

The audio thread watches its own load. Where the device can't keep up (a phone, or any machine once
it heats up and slows down) fewer notes may sound at once and the oldest fade out over a few
milliseconds, so the soundtrack thins instead of crackling. **Settings → Performance** shows the load.

Chromium's audio thread does not flush denormal numbers (doubles under 2^-1022) to 0, and arithmetic on them is many
times slower: a decay left to run on after it is silent costs more than the note did. The filters clear their own
state (`zap`), a struck note's blow (`Strike`) ends once it is under the smallest float, and so does a layer's gain. A
new unit with an exponential decay needs the same.

`tools/motif-gallery.mjs --out gallery --legacy` renders a page of songs side by side (founders of
every archetype, lineages of mutants drawn over their parents, sweeps of one trait at a time, each
with a recording and, with `--legacy`, the old generator's line) and prints how alike they are.

Loudness follows distance, as if the camera were a listener at a height proportional to the view.
Each sound is as loud as `dRef / d`, and a view `d` times wider holds `d²` times as many cells, so a
region's loudness depends on how much is happening there, not on the zoom. Zoomed in on a dozen
cells you hear each one, panned to where it is. Zoomed out, the single voices give way to a swarm:
every cell sound in view becomes one grain, a soft note of its species' motif rung by random
impulses (SuperCollider's `Dust` into `Formlet`), and thousands blur into a murmur. Distance is
heard as it is in water or air: far grains swell in slowly, ring long and lose their highs, and
diving in sharpens and opens them until single voices step out. Close up the voices are held
back a little, so diving in is not a jump in level.
Up close only a fair sample is played and each played note carries the power of the ones it stands
for, so the audio thread never plays more than a few dozen voices. Selecting a cell brings its species forward;
a Lab highlight pushes the others back. Songs and accents keep a pulse that follows the simulation's speed:
slower when time is slowed, faster (up to 4×) when it runs fast; the score quickens by only the square
root of that, so sped-up time is heard without the score turning into a blur. Life sparking from silt
rings as a short shower of chord tones, a different figure each time and only a few a second; between
showers a spark is a single soft grain.

Around the cells plays a slower, mostly ambient score (`src/audio/score.js`). Each climate era brings its own
ensemble, two of thirteen layers: notes on loops of incommensurate lengths that drift a step now and then,
interlocking figures built from the reigning species' motif that mutate a note at a time, a felt piano breaking
chords, dub chords dissolving into echoes, string chords swelling, far sonar pings, an echoing arpeggio that climbs
as the tide rises, a muffled heartbeat under a haze, a slow voice-led chorale, sparse wandering melodies, a beating
harmonic veil, long chord vistas that swell and ebb, and prime-ratio bells phasing. Within a long era the
progressions and patterns evolve every thirty bars or so. The season's tide shapes them: as it strengthens they
gain voices and brightness, as it slackens they thin out. What is in view colors them too: the room and its
atmosphere change for cells basking in light, a view of cysts, ice, hot water, reefs or barren water, and the
weather has its own textures (rain, a drought's dry air, a frost). Waves wash in more often at high tide and are heard best from afar. A new era is a
modulation: a low piano chord sinks into a long reverb while strings swell on a chord the old and
new keys share, then resolve into the new key, and a piano interlude develops the reigning
species' motif in its own rhythm. Interludes also mark a new reigning species and the height of a season. Nothing
glides: the sea and the drone change pitch by fading a new voice in over the old.

Every world has its own music. A seed drawn with the world (and kept when it is saved) picks the key
and mode it opens in, its first ensemble, the figure it opens on, and one of eight overtures
(`OVERTURES` in `score.js`).
With each era's name it also picks that era's key, ensemble, progression, loops and calls, so an era
keeps its name's mode but not the same arrangement in every world. The overture plays over the
warm-up's sped-up first minutes and lands, once real time begins, on the reigning species' motif.

It runs in an AudioWorklet as a sample-level port of SuperCollider voices (see
`tools/audio-parity/`). `tools/listen-capture.mjs` records what the soundtrack hears from a headless
run at several zoom levels, and `tools/listen-render.mjs` renders such a capture offline and reports
loudness and density per view, for tuning without a browser (`--repeat`, `--season` and `--era`
stretch a capture into a long piece with seasons and era changes). `tools/listen-score.mjs` renders a
capture as a new world opening at a given speed (`--warm` ends a warm-up) for several world seeds and
reports how repetitive it is note by note and how different the worlds' openings are.
