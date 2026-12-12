# Tidemote

![Cells of many species under a darkfield microscope](docs/media/hero.jpg)

A sealed ecosystem of up to millions of particles that live, eat, breed and die in your browser, simulated on the
GPU with WebGPU. Some cells drink the moving light of the tide. Others graze on the photosynthesizers, and others
hunt the grazers. Scavengers break down the dead and return them to the water as silt, and from that silt the next
generation builds its children. Children mutate into new species. Species that bond grow into bodies: filaments,
branched fronds, spirals, packed tissues, some with beating tails that swim. Every 10 to 18 minutes the climate
turns, and now and then the pool dries, storms, freezes or is shaded by drifting duckweed. It makes its own music
too: each cell sings its species' song over a score that follows the world. Leave it running and it keeps changing
for hours.

No hand steers any of this: every ecological rule is local. The colonies and food webs emerge from simple rules
acting on the mutating genome each cell carries.

**Play it at [tidemote.com](https://tidemote.com)**, or install it from there as an app. A desktop app for Steam and
itch.io is built from the same page ([docs/desktop.md](docs/desktop.md)).

<table>
<tr>
<td><img src="docs/media/close-hunter.webp" alt="A hunter moving through a colony, close up"></td>
<td><img src="docs/media/rod-swirl.webp" alt="The rod stirring the water and the cells around it"></td>
</tr>
<tr>
<td><img src="docs/media/exposure.jpg" alt="A long exposure of cells drifting on the currents"></td>
<td><img src="docs/media/lab.jpg" alt="The Field Lab's census beside the world"></td>
</tr>
</table>

## What you can do

- **Watch:** Zoom from the whole pool down to a single cell's organelles, or let the auto camera track the world with live notes on what's happening on the screen.
- **Listen:** A procedural ambient soundtrack follows whatever is in view, with each cell singing its species' song layered over a symphony of births, deaths, and other events in the pool.
- **Inspect:** Click any cell to peer into its mind and see what it is currently doing. See a breakdown of its complete genome which defines its body, song, and behavior. The Field Lab sidebar shows the census, species lineages, charts, a field guide, and a chronicler logs the world's natural history as it happens.
- **Intervene:** Manipulate the pool with microscope tools (a lamp, heated stage, cold probe, needle, and pipette), ride and steer a cell directly, or save and bring genomes between worlds with species cards.
- **Weather Catastrophes:** Over time, the world experiences random special events that test the resilience of every species in the pool: storms, frost, droughts, and shadowing duckweed.
- **Save and share:** Save worlds, record video, and share species cards.

See [docs/playing.md](docs/playing.md) for the controls and everything on the page.

## Running it locally

Open `dist/tidemote.html` in a browser with WebGPU (a current Chrome or Edge, Safari on macOS 26 or iOS 26, or
Firefox on Windows). It is a single self-contained file. If the browser blocks WebGPU on `file://` pages, serve the
folder with `python3 -m http.server -d dist 8000`. To build it from source:

```sh
npm install
npm run build   # writes dist/tidemote.html
npm test
```

More in [docs/web.md](docs/web.md) and [docs/development.md](docs/development.md).

## Documentation

[docs/](docs/README.md) has the full index. Good places to start:

- [How the simulation works](docs/simulation.md): a step on the GPU, the genome and the local rules, with links to
  the ecosystem, energy, bodies, heat, stone and climate.
- [Playing](docs/playing.md): the page, controls, saves, the auto camera, cards and the hand.
- [The look](docs/look.md) and [the soundtrack](docs/soundtrack.md).
- [Performance](docs/performance.md), [the desktop app](docs/desktop.md) and [releases](docs/release.md).
- [Developing](docs/development.md) and [headless runs and the balance gate](docs/headless-gpu.md).

Older plans and studies are kept in [docs/archive/](docs/archive/README.md); they do not describe the current code.

## Inspiration

- [Particle Life • Sandbox Science](https://sandbox-science.com/particle-life)
- [Falling-sand game - Wikipedia](https://en.wikipedia.org/wiki/Falling-sand_game)
- [Mote: An Interactive Ecosystem Simulation — Peter Whidden - YouTube](https://www.youtube.com/watch?v=Hju0H3NHxVI)
- [Proximity Structures: Playing around with PixiJS](https://www.hallada.net/2017/08/07/proximity-structures.html)
- [Oblivion GFX — GMUNK](https://gmunk.com/Oblivion-GFX)

## License

Tidemote is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It is distributed WITHOUT ANY WARRANTY; see [LICENSE](LICENSE).

The soundtrack's unit generators (`src/audio/ugens.js`, and the band-limited saw in `src/audio/voices.js`) are translated from [SuperCollider](https://github.com/supercollider/supercollider) 3.13.0's server plugins, Copyright (c) 2002 James McCartney and the SuperCollider contributors (MoogFF ported to C++ by Dan Stowell from Java code by Federico Fontana), licensed under the GNU GPL, version 2 or any later version. The voices themselves are translations of tidemote's own SuperCollider score.
