# Playing Tidemote

What a viewer sees and does on the page, and where each part is described in depth. Every key and controller
button is in one table, `src/input/actions.js`, which the Controls dialog (**?**) shows too; the table below
follows it, with Xbox names for the controller (A south, B east, X west, Y north).

![The Field Lab beside the world](media/lab.jpg)

## Starting

The opening screen is the main menu. **Begin** starts a new world (a click or a key anywhere does too). Two
readouts under it are for those who know Tidemote: **Particles** sets the new world's count over the one measured
for this GPU (kept for later visits), and **Saved worlds** opens a save, or a `.tidemote` file, instead. Browsers
play audio only after a click or key, so the new world waits behind the menu and its first moments are seen and
heard.

On start the page sizes the universe to the GPU: it times the new world's steps and fixes the particle count so a
frame takes about 10 ms of GPU time. A GPU that would get fewer than about 100k particles that way, and every
phone, gets a world sized for 30 fps instead. The page aims for 60 fps (as a whole number of the display's
refreshes). If frames later run late it eases the effects shown, then the render resolution, then the frame rate,
taking coarser steps so simulated time keeps pace; it never changes the particle count. See
[performance.md](performance.md).

A world starts the way one recovers from a collapse: a little life in small colonies in empty water, the predators
waking from cysts over the first five minutes ([founding.md](founding.md)). The first minute would be bare, so the
page runs a new world's first two simulated minutes at Max (a few seconds), with a notice saying why, then returns
to real time. Choosing a speed ends the warm-up early.

## Controls

| What | Keys and mouse | Controller |
| --- | --- | --- |
| Examine a cell or particle | click | A |
| Pan, zoom | drag, W A S D or arrows, wheel, − and = | left stick, triggers |
| Reset zoom | Z | R3 |
| Auto camera, next scene | P, X | d-pad up |
| Back (put away the tool, stop riding, close a panel, clear the highlight) | Esc | B |
| Menu (once nothing is left to close) | Esc | ≡ |
| Pause | Space | d-pad down |
| Slower, faster, real time, max | `,` `.` `/` `>` | d-pad left and right |
| Ride the picked cell; while riding, switch to the newest kin | Enter; Tab | X; A |
| Steer while riding | W A S D or arrows | left stick |
| Tools: 1 loupe, 2 touch, 3 lamp, 4 shade, 5 warm, 6 cold, 7 needle, 8 pipette, 0 pan | 1–8, 0 | LB rose |
| Use the tool, change its radius | click, `[` `]` or Shift+wheel | A, right stick |
| Pipette: loading or dispensing | hold Shift | X |
| The bench drawer | B | RB tap |
| Light, heat and tide maps, currents | G, E, H, C | RB rose |
| Trails, glow, microscope look | T, Y, O | RB rose |
| Film | R | RB rose |
| Fold or open the Field Lab | K | View |
| Settings, Controls | V, ? | ≡ |
| Sound on or off | M | Settings |
| Full screen, hide readouts, hide everything | F, I, U | Settings |
| A new world (asks first) | Shift+R twice | ≡ → New world |

Controllers (Xbox, PlayStation, Switch, the Steam Deck) are covered in [controller.md](controller.md).

## Time

The time control in the dock pauses, steps the speed along ×¼ … ×1, ×1.25, ×1.5, ×2, ×4 … ×512, returns to real
time or runs as fast as the GPU allows: **Fast**, drawn every frame, and **Max**, drawn about 30 times a second so
the steps get more of the GPU. Simulated time is paced by real time, after Glenn Fiedler's "Fix Your Timestep!": the
frame timestamps, times the speed, are owed to the simulation, and each drawn frame pays all of it in equal steps of
at most about 1/60 s, so ×1 is real time at any refresh rate. Speeds above ×1 are offered only while the GPU can
sustain them. A speed the GPU cannot reach in 1/60 s steps takes coarse steps of up to 6/60 s, which keep the
ecology of normal steps ([fast-forward.md](fast-forward.md)).

## The bench

The page is laid out as an instrument bench around the world:

- **The status rail** along the top: epoch, era, light, tide, and full screen at its right end.
- **The Field Lab** on the left (**K** folds it to a tab): the census (what the world is made of, living cells by
  species, diets, movement and bodies, and the log), then species, lineage, charts, the full log and a field guide
  that explains the ecology. Point at the census chart to name a species, click to open it.
- **The specimen panel** on the right when something is picked: behavior (what the cell is doing and why, from a
  replay of its last step: `src/mind.js`), body, species (its song, sigil and line of descent) and genome. Its rows
  keep fixed heights, so live figures change in place.
- **The dock** along the bottom: time, Auto, the tools, Film, Sound and Settings.

On a phone the Lab opens from the dock over the world, and the specimen panel is a sheet that peeks above the dock.
Lengths and speeds are shown in micrometers, taking an ordinary cell to be 10 µm across.

**Settings** (**V**) holds only preferences: Display (the look, glow, trails, the water's surface, overlays such as
song marks and annotations, the controller's button prompts), Audio (volume and the mix, [soundtrack.md](soundtrack.md))
and Performance (adaptation, render scale and its auto floor, pixel density, target frame rate, the particle count,
a live readout of fps and GPU time, a profile to copy, and error reports, [error-reports.md](error-reports.md)).

## The menu, saving and loading

**The menu** (Esc once nothing is left to close, ≡ on a controller, the TIDEMOTE wordmark, or Menu in a phone's
dock) holds what is about this world: **Save and load**, **New world** (with its particle count), **Pool events**
(which of the pool's catastrophes may happen, or start one now: [climate.md](climate.md)), then Settings, the
Controls, About and, in the desktop app, **Quit**. The world keeps running behind it.

Saving keeps the world to come back to: every particle and genome on the GPU, the species' names and lineages, the
chronicle, the history and the climate's eras (`src/worlds.js`). Saves are kept in the browser (IndexedDB), and each
can be downloaded as a `.tidemote` file to open on another device. Loading one asks first, since it discards the
world running. The desktop app keeps saves as files for Steam Cloud and keeps the last session for **Continue**
([desktop.md](desktop.md)).

## Looking closer

Zooming in resolves each cell: outlines from about 3 pixels of radius, interiors at 12 to 26 pixels, organelles
and fine texture at 30 to 65. A cosmetic shape gene picks one of twelve families of outline (lobose and filose
amoebae, radiates, desmids, horned armour, spindles, slippers, whorls, vacuolate crescents, stalked bells, bead
chains and lattice frustules), and a minority favor forms suited to their minerals, feeding, swimming or bonding.
Bonds are drawn by kind (walls, bridges, threads, pads, hyphae, stalks, nets, jelly). Zoom changes only how a cell
is drawn, never the ecology.

The view is seen through a darkfield microscope (**O** turns the look off): murk drifting through the focal plane,
a soft edge to the field, dust on the eyepiece, the camera's grain, the lamp's light and its bloom. A faint
suspension of cosmetic fragments follows the currents. The loupe (tool 1) is a glass lens over the world. All of it
is in [look.md](look.md); on an HDR screen highlights shine past white ([hdr.md](hdr.md)). Cell events (births,
deaths, bites, cysts) are animated close up ([animation.md](animation.md)).

![Cells close up](media/close.jpg)

## The auto camera

Left alone for a minute (three with the specimen panel or a Lab record open), an auto camera takes over and films
the world: establishing shots of the whole torus, scenes where a survey of the world finds life dense, diverse and
busy, long takes following one organism, and visits to new species. Between shots it rises, crosses and descends
along a smooth zoom-and-pan path, trailed through a damped spring. A caption says where it is heading and what is
in view. Dragging or scrolling takes the view back; **P** (or Auto) starts or stops it, and Settings → Display →
Auto when idle turns the takeover off. Shot planning is `src/director.js` over the observational survey
(`SURVEY_WGSL`).

With the auto camera (by default) **live annotations** label what is happening in view: who is hunting or grazing
whom, a species scalding in its own warmth, cells stilled by the cold, a bloom, a new species
([annotations.md](annotations.md)).

## The chronicler, cards and films

Now and then a **chronicler** writes what happened into the log, in the voice of an old narrator: a post-mortem
for a species that mattered, a crash or a boom and why, an arms race, a reign's end, what an era or a pool event did.
It speaks only when something notable happened, a few times an hour at most, and the auto camera goes to look
([chronicler.md](chronicler.md)).

A species' **Card** (in the specimen panel) is a trading card for it: a portrait, its numbers and history, how it
lives, its record, sigil, song and line of descent and the chronicler's latest line, to save as a PNG with its
song as a clip. You can give the species a name of your own there. A card carries the genome, in its PNG and in a
QR code linking to Tidemote, so a species saved to the Lab's cabinet can be carried into any world
([hand.md](hand.md), The cabinet).

**Film** (**R**) records the view as a video, captions and soundtrack included, until stopped ([film.md](film.md)).

## A hand in the world

The bench's tools (**1**–**8**, or **B** for the drawer) are a microscopist's: the loupe, a touch that rings and
stirs the water, a lamp and a shade, a heated stage and a cold probe, a needle that pricks a cell or cuts bonds, and
a pipette that draws organisms up and sets them down elsewhere. Each does only what the world could do itself,
slowly and in one place; a touched world says so in its saves and cards, and the chronicler tells of the hand as it
tells of the weather. **Enter** rides the picked cell: the view dives to it and follows it, and W A S D steer it, one
drive among its hunger and fear; a body is steered whole. See [hand.md](hand.md).

![The rod stirring the water](media/rod-swirl.webp)
