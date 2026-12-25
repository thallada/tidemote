# Desktop build (Steam)

Releases (CI builds for every OS, Steam branches, itch.io) are in docs/release.md.

`desktop/` wraps the built page in Electron, its own npm package so the sim's dependencies stay as
they are. `scripts/stage.mjs` runs `build.mjs` and copies `dist/tidemote.html` to
`desktop/page/index.html`, which `main.js` serves from `app://tidemote/` (an origin of its own, so
localStorage settings persist in Electron's userData directory).

The page finds the shell as `window.tidemoteDesktop` (`preload.cjs`; every call goes to the main
process, which passes Steam's on to the Steam helper, below) and is otherwise the same page as on the web:

- `worlds`: the saved-world store (list/put/get/remove, as `createWorldStore` in `src/worlds.js`),
  as files (`desktop/worlds.js`), with the Workshop's subscribed worlds listed among them.
- `steam()`: `{ on, appId, cloud, user }`; without Steam the page hides what needs it.
- `achieve(id)`, `workshop.share(id, { title, description })`, `workshop.browse()`, `workshop.open(item)`.
- `film`: a film written as it is made into `Videos/Tidemote` (`open(name)` → `{ id, free }`, `write`,
  `patch`, `close` → its path, `abort`), as `NAME.part` until it is closed (docs/film.md).
- `fullscreen`: `toggle()`, `get()`, `on(fn)` and `forced()` (true under gamescope, where the page hides its
  full-screen button).
- `reports`: `set(on)`, the viewer's error-report choice for the main process, and `info()` →
  `{ store, environment }` for the page's own reports (Error reports, below).

The window opens full screen, and windowed (1600×900) only when the player last left it windowed
(F11, F or the top bar's button); `main.js` keeps that in `userData/window.json`. `--windowed` opens a
window whatever was kept and keeps nothing, for the scripts that drive the app (`smoke.mjs`,
`launch-check.mjs`).

## Saves and Steam Cloud

Each save is three files in `userData/worlds/`: `ID.tidemote` (the world, as `encodeWorld` writes it),
`ID.jpg` (a 1024² picture of the view, drawn offscreen by the card portrait's renderer, `takeView`
in `src/main.js`) and `ID.json` (its meta, written last so a list never shows a save half written).
Each is written to `.part` and renamed.

A save keeps about 8.5 bytes a particle, a third of what the plain buffers gzip to (`compact`
in `src/compact.js`, `toColumns` in `src/worlds.js`):

- Particles and intents go by columns, most in byte planes.
- Positions are kept as the grid cell each lies in (the change from the particle before: particles
  lie sorted by cell, so it is nearly always 0) and the place within it to 2^-10 of a unit (0.06 µm;
  a cell is about 10 µm across). Velocity, energy and age are cut to 10 mantissa bits.
- Silt takes new ids, in the order it lies, after every id given so far. An id seeds only a grain's
  random draws and how it is drawn up close, so an opened world is the same but for the outlines and
  turns of its silt grains at full zoom (`runs/idlook/compare-close.png`); ids in order cost almost
  nothing where 3 million in no order cost 9 MB. Each load uses up as many ids as there is silt
  (the u32 counter lasts about 15 simulated days of births at 3.4M particles).
- Intents keep their action words only for cells with a claim pending; genera with no species left
  in the registry drop their founder's genome.
- Of the heat buffer, temperatures and relief (which eras move) are kept; the ice order is built
  again from the seed (`writeState`, which also takes the CPU's relief from the save).

A young 3.4M world: 75–80 MB at first, 39 MB by columns, 27.5–28.8 MB now. 48 paired forks
(`tools/fork.mjs`, a `kept` variant, 60 s at 32k) found a saved world runs on like the original
(1 of 72 rates past its 95% interval, none of the guilds' populations). Left in a save is mostly
randomness: velocities (Brownian, about 11 MB) and the places within cells (about 8 MB). zstd-19
would take 5% more off at ten times the time, and browsers do not read it.

The file is written in a worker (`src/save-worker.js`, bundled into the page by `build.mjs`; `encodeStateAway` in
`src/worlds.js`), one for each save, so the world runs on while it is: on the page's own thread a save held every
frame for 1.4 s at 1M particles and 5 s at 4.2M (Chromium on four cores), now about 0.07 s at either, for about 0.1 s
more in all. The worker is started, then the world is taken, its buffers given to the worker, not copied, and the page's
record as a structured clone, checked first (`clonable`) for what a clone would change without a word, so a save still
refuses what `pack` cannot keep, by name. The bytes are the same whoever writes them.

The page writes the file itself, holding its frames as before:

- where no worker starts (a policy that forbids it, or none ready in 5 s);
- when a worker fails (an error, no memory, no answer in 60 s): the buffers went with it, so the world is taken again,
  a moment later. A save fails only as the page's own does. Later saves on that page ask for no worker;
- for the last session and a stopped world's save (`away: false`): no world runs on to be held up, so a worker is
  nothing but one more thing to fail.

## Quitting and the last session

The menu (Esc once nothing is left to close, ≡ on a controller, the TIDEMOTE wordmark; `gameMenu` in `src/main.js`)
ends with **Quit Tidemote**, the window's only way out from inside the app, which opens full screen. When the world
has run since it was last saved or loaded (`unsaved()`), Quit asks: **Save and quit** keeps it as the *last session*,
**Quit without saving**, or Cancel; otherwise it quits at once. The last session is one save, `w-last` (meta
`last: true`), written over each time, which Steam Cloud syncs like any other; the opening menu shows **Continue**
(its age beside it) while one is there, and it is listed with the others. A film being made is finished first.

Closing the window (its ✕, Alt+F4) does the same without asking: the main process holds the window (`close`
prevented) and sends `closing`, the page keeps the last session if the world has run since its last save, waits for
a save from the menu still being written, then calls `tidemoteDesktop.quit()`. It waits at most `CLOSE_WAIT_MS` (30 s,
room for a large world to be read back and encoded); a second close, a page that never registered (`onClosing`) or one
whose renderer is gone closes at once. A world still on the opening menu, never begun, is not kept. The browser build has no Quit (a page cannot close its
own tab). `desktop/scripts/launch-check.mjs` checks Quit → Save and quit after its launch check: the app exits by
itself and has written `w-last` (one already there is put back).

## Save versions

`SAVE_VERSION` in `src/worlds.js` is semver, kept in every file's head and in its meta (so a list
can tell before reading the world). A save opens only in a version of its own major:

- major: anything older versions cannot read, or that makes older saves unreadable (a buffer's
  layout or `P_BYTES`, what `readState` keeps, `compact`'s columns, what the page's record means).
  4.0.0: positions by cell, silt ids, the heat buffer trimmed.
  5.0.0: the heat buffer's two unused blocks gone (temperature, floor, ice order).
  6.0.0: the head keeps Sets, Infinity/NaN/-0, undefined and shared objects exactly (pack refuses what it cannot keep); a Set saved as {} had frozen loaded worlds at their next climate event.
  7.0.0: a genome's born is on the GPU's clock (simulated time modulo SIM_CLOCK, shaders.js), raindrops' times kept in f64.
  8.0.0: the heat buffer keeps the water's ice (a fourth block, each cell's frozen share, then how many cells hold ice).
- minor: additions to the head a version of the same major can do without (a field, a part of the
  page's record). A newer version must give old saves of its major a default for what it added.
  Buffers are never minor: `openWorld` wants every buffer it knows at exactly the size
  `stateSizes` gives, so a buffer added, removed or resized is a major change.
  7.1.0: the page's record keeps the hand's acts and the pipette's contents (`life.hand`, `life.pipette`; empty
  when absent) and a save's meta whether its world was touched.
  8.1.0: the engine's record keeps a floor shift under way (`cpu.floor`, as `snapshot` keeps it: the era and drift
  of one still being worked out, or the floor it eases from and to; none when absent), so a world saved during a
  shift goes on shifting.
  8.2.0: a save's meta says whether it is the last session (`last`, the one the desktop app keeps as it quits;
  absent or false otherwise).
- patch: fixes that change nothing a reader sees.

The menu's Save and load lists a save of another major as "Needs a newer Tidemote" or "From an older
Tidemote", without Load or Share. Files from before versions ('TMW1', 'TMW2') count as older.

Steam Cloud keeps that folder by Auto-Cloud, with no API calls. In Steamworks → Application →
Steam Cloud, set a quota (a few GB, a few hundred files: saves are large) and, under Auto-Cloud,
one root per OS, subdirectory `Tidemote/worlds`, patterns `*.tidemote`, `*.json`, `*.jpg`:

| OS | Root |
| --- | --- |
| Windows | `WinAppDataRoaming` (`%APPDATA%\Tidemote\worlds`) |
| Linux | `LinuxXdgConfigHome` (`~/.config/Tidemote/worlds`) |
| macOS | `MacAppSupport` (`~/Library/Application Support/Tidemote/worlds`) |

The Worlds tab says "Kept on this computer and in Steam Cloud" when Cloud is on for the account and
the app.

## Workshop

A save's share button (the menu's Save and load, shown with Steam running) asks first, then makes a Workshop
item (public) holding `world.tidemote` and `world.json`, the save's preview as its picture, and opens
its page in Steam (where the sharer can change its words and visibility, and accepts the Workshop
agreement if Steam asks). The save remembers its item (`meta.workshop`), so sharing it again updates
it. Worlds subscribed to list under "From the Workshop" once Steam has downloaded them (the tab
follows a download), to load or unsubscribe. Steamworks → Workshop → General must enable
ISteamUGC file transfer. Workshop pages open in the Steam client (`steam://url/...`), not the
overlay: steamworks.js's Electron overlay forces in-process GPU and turns off direct composition,
and it would need the SDK in the app's own process, which the helper rules out (below).

## Achievements

`src/achievements.js` lists them (ids are Steam API names; names and descriptions to enter in
Steamworks → Stats & Achievements, each with an achieved and an unachieved icon). They come in three tiers:

- **core** (paced, below): what most viewers meet by watching one world for a few hours: the
  chronicler's first story, hunter and hunted in a cycle, an arms race, a genus's radiation, a wave of
  extinctions, each of the four pool events seen through, a comeback from ten cells or fewer, a reign
  of half an hour or more ended, the last of a guild, fifty stories read, a world kept a day;
- **rare** (never held): what few worlds come to, or only a world left running a day: one species
  nine tenths of all life, a reign of six hours, a hunter holding the pool an hour, one species through
  all four kinds of event, life down to its last few cells, life sparked from the silt grown to three
  quarters of the pool, a singer of the five tones taking hold, a species a day old (each in none or
  one of 24 to 36 eight-hour worlds measured at 131k), and life all but failing and returning (a
  quarter to a half of them). Mark these hidden in Steamworks;
- **viewer**: the viewer's own doing: a species named, a card saved, a minute filmed, a cell ridden, a
  species carried into another world, a world shared on the Workshop.

An achievement comes from a story the chronicler tells (`story`: firsts of a kind by `kind`, `key` and
`moment`, sized by what the story carries: a comeback's `low`, a reign's `span`), or from the world's numbers
each census (`world`, given `worldFacts`: the pool's events come and gone, the most numerous species'
share, guild and reign, the oldest species, what one species has lived through, the fewest cells
since the most, singers that took hold), or from the page (a name, a card, a film, a ride, a stranger,
a share; fifty stories read are counted in localStorage).

Pacing: core achievements come at least `PACE` apart (20 simulated minutes and three real ones,
`createPacer`), because a world's opening is a recovery's boom and bust in which radiations, crashes
and comebacks come every few minutes; a held one is earned when its story or number comes again,
which for these is soon. Rare and viewer achievements are never held. A story that would earn an
achievement not yet earned (`worthy`) is told soon after it happens (the chronicler ranks it above its
borrowing bar, `T.worthy`), so the achievement arrives with the story in the log; once Steam has
taken an achievement (kept in localStorage, `tidemote.achieved`) its stories are told as any others.

Measured with `tools/achievelab.mjs` (the built page headless at Max with the chronicler's real-time
gap off, recording every story weighed and told, the world's numbers each minute and the page's own
unlocks, collected through `__tidemote.achLog` without the desktop app) over many worlds, summed by
`node tools/achievelab-report.mjs runs/ach/X/*.json` (`--replay` scores recorded worlds against the
module's present thresholds and pacing). Check threshold changes with it. `test/achievements.test.js`
and the chronicler tests check the mapping.

## Steam in a helper process

The Steamworks SDK never loads in the app. `desktop/steam-helper/helper.cjs` is a small program of its own
(MIT, with its own `LICENSE`; docs/release.md, License) and the only code that loads steamworks.js and
Valve's `steam_api`. `desktop/steam.js` starts it as a separate process with `child_process.fork`: the
app's own executable run as plain Node (`ELECTRON_RUN_AS_NODE=1`). The two exchange plain JSON messages
over Node's IPC pipe: `init`, `status`, `achieve`, `deck`, `keyboard`, the Workshop's `ugc.*` calls and
`quit`, with item ids as decimal strings. `desktop/steam-helper/README.md` documents the protocol and why
the helper is a forked process rather than a `utilityProcess`. The packager unpacks the helper and
steamworks.js into `resources/app.asar.unpacked/`, so the helper runs from real files.

- **Starting.** The helper starts while Electron gets ready. Every Steam call from the page waits until
  `init` has answered, so the first `steam()` gets the real status. A build with an app id of its own
  waits for that answer before opening its window, in case Steam relaunches it
  (`SteamAPI_RestartAppIfNecessary`, run in the helper: on `restart` the app quits).
- **Without Steam.** If the helper cannot start, its `init` times out (20 s), or Steam is not running,
  Steam is off with the reason (`status()` → `{ on: false, loaded, why }`) and the helper is stopped. The
  app runs exactly as before. `loaded` says whether the helper loaded steamworks.js's addon (the launch
  check needs it).
- **Failures later.** If the helper crashes, every pending call fails and Steam turns off for the rest of
  the session (the page's calls answer `false`, the Workshop's list shows only the own saves). There is no
  restart. Each call has a time-out: 10 s, longer for Workshop uploads (30 min) and the keyboard (an hour).
- **Quitting.** On `will-quit` the app sends `quit` and closes the pipe. The helper also exits on its own
  whenever the pipe closes, so a crashed app does not leave Steam counting it as running.
- `test/steamhelper.test.js` drives the client against fake helpers (Steam off, no start, a crash on `init`
  and later, a hang, a relaunch), runs the real helper under Node, and checks that the helper imports
  nothing but steamworks.js and Node built-ins. `scripts/launch-check.mjs` checks on Linux that the app's
  own process never maps `steam_api`.

What a separate process changes, and what is still unchecked because it needs Tidemote's own app id and a
Steam client:

- **Who calls `SteamAPI_Init`.** The helper does, as a child of the process Steam launched. That process
  passes down its environment, which includes `SteamAppId` and `SteamGameId`. This is the usual launcher
  pattern: Steam starts one program, and a child of it initializes the API. steamshim inverts it (its
  helper is the parent Steam launches and the game is its child), but either way the process that holds
  the SDK is not the GPL program. Not yet verified: that Steam shows Tidemote as running and counts its
  playtime for the whole session, that achievements unlock under its app id, and that the floating
  keyboard shows on the Deck. It all worked in-process as Spacewar (Status below). Playtime should follow
  the launched process (the app) rather than the helper, but that is unconfirmed.
- **`RestartAppIfNecessary`.** It now runs in the helper. It reads the same inherited environment, and
  Steam relaunches the app's configured executable, not the helper. Unverified until `APP_ID` is set.
- **The overlay.** Unchanged. It was never in use: Chromium renders in its GPU process, not the process
  that called `SteamAPI_Init`, and the in-process-GPU workaround was never turned on. Steam injects its
  overlay into processes it launches whatever the helper does. Whether it draws over Chromium's GPU
  process is as unmeasured as before.
- **Steam Cloud.** Unaffected: Auto-Cloud syncs the saves folder with no SDK calls.

## Steam app id

`APP_ID` in `desktop/steam.js` is 0 until Steamworks gives Tidemote one; then a release build
relaunches through Steam when started directly. Until then Steam starts only when the app is launched
by Steam or with `TIDEMOTE_STEAM_APPID` (480, Valve's Spacewar, for testing).

```
cd desktop && npm install
npm start                                            # build, stage, run in Electron
npm run package -- --platform win32 --arch x64       # out/Tidemote-win32-x64/, a Steam depot's contents
tools/gpu-node.sh desktop/scripts/smoke.mjs --exe 'C:\...\Tidemote.exe'   # adapter, fps, screenshot
tools/gpu-node.sh desktop/scripts/smoke.mjs --exe '...' --steam 480          # and the shell, as Spacewar
```

Under WSL, copy a Windows package to a Windows path (`%LOCALAPPDATA%\tidemote-desktop`) before
running it; the smoke check drives it with Playwright's Electron launcher and writes
`runs/desktop/smoke/{report.json,window.png}`. With `--steam APPID` it also checks Steam's status, a
save through the menu's Save and load (its files and preview, read back, deleted), an achievement call and
the subscribed list; it publishes nothing.

## Why Electron

Electron ships its own Chromium, so WebGPU (Dawn, DXC on D3D12) behaves the same on every machine
as in Chrome. Tauri uses the system webview, and WebKitGTK has no WebGPU, which rules out Linux and
the Steam Deck. The simulation runs no faster than in Chrome; what the shell adds is a fixed browser
version, its own switches, real fullscreen and saves the browser cannot evict.

## Shader cache

Chromium keeps compiled WebGPU pipelines per profile (`DawnWebGPUCache`), so a load after the first
starts the world in about 0.6–0.8 s instead of 4.4 (RTX 4070 Ti; the page's own `boot` times, in
Settings → Performance → Copy profile). Why an update undid that (Chromium source, October 2026):

- The GPU process looks pipelines up only in an in-memory cache of 6 MiB
  (`kDefaultMaxProgramCacheMemoryBytes`), one for the whole profile, every site's WebGPU shared.
  `--gpu-disk-cache-size-kb` never reaches the GPU process; `--enable-features=AggressiveShaderCacheLimits`
  doubles it.
- At startup the browser hands it every entry on disk, newest first, and each one past 6 MiB pushes out
  the earliest loaded: with more than 6 MiB on disk, the newest entries lose to old ones.
- The disk cache (blockfile, also 6 MiB, no entry over 768 KiB) trims only after five minutes of
  browser uptime, so an old version's pipelines stay.

Tidemote's compiled set is about 5–6 MiB of that (47 entries, the largest `lifeMain` at 550 KiB), so
after an update old plus new no longer fit, and every load compiled the newest, largest pipelines again
(about 3 s), indefinitely. It was measured with `runs/perf/cpu/cache-probe.mjs`, a one-off kept outside the
repo (fresh Chrome per load, one profile; `STEPS` of builds and `#k=` hashes, the cache folder after each).

- The desktop app empties `DawnWebGPUCache` when the page's hash differs from the last launch's
  (`shader-cache-page` in userData), before Chromium opens it: the first launch of each version
  compiles, the rest find everything.
- The web page keeps the hash of what it has the browser compile (`__TIDEMOTE_SHADERS__`); when it
  changes, it fetches `fresh-shaders.txt`, which answers `Clear-Site-Data: "cache"` (`site/_headers`).
  That empties the profile's shader caches (every site's; Chromium ignores the origin there) and
  Tidemote's HTTP cache, not its saves or settings. The GPU process keeps what it loaded at startup,
  before any page or header can act, so the first visit after an update compiles what changed (about
  3 s), the second what the clear took (about 3.5 s), and loads are back to 0.6 s from the third.
  Measured (October): without it 4.6, 3.1, 3.0 s on, never better.
- That hash is of the pipelines themselves (`tools/shaderhash.mjs`, run by `build.mjs`): the page's own code asks a
  stand-in for the GPU for every pipeline it can, on each kind of machine and canvas, and their WGSL, entry points,
  overrides and state are hashed, with what `src/main.js` asks of the device and the engine. So an update that changes
  only JavaScript or a comment clears nothing (until December 2026 the hash was of `shaders.js`, `engine.js` and
  `wgslparts.js` as text: of the 29 deploys of a month that cleared, 6 had changed no shader). Code whose shaders depend
  on something the stand-in does not know, or that makes pipelines in a new place, is refused: the build then hashes
  the whole source, which clears after every edit, and `test/shaderhash.test.js` fails until `pipelines()` there tries it. The order
  shaders compile in is not in the hash: what Chrome holds then follows a new order over the next visits.
  `test/shadercache.test.mjs` opens the built page on a stand-in for the GPU and fails if it asks for a pipeline the hash
  does not hold.
- Should the hash miss a change all the same, the page notices (`src/shadercache.js`): where 4 or more of the shaders a
  start waits longest for (`KEPT`) took over 300 ms on two visits in a row, not counting a first visit or one that
  cleared, the next clears once more. At most once in 30 days, new shaders or not, since where the cache never holds the
  set (a slow GPU, a Chrome that ignores the clear) it does not help. Only in Chromium off phones, where that cache matters.
  A request that fails, or is answered with a 5xx, is made again on the next visit.
- By December 2026 the compiled set was twice what the cache holds: 118 pipelines, 380 entries, 11.8 MiB (an RTX 4070
  Ti; `tools/perf/boot.mjs --sizes 1` reads the cache entry by entry), so some compile again on every visit whatever is
  done. Which ones depends on the cache (Chromium 159's source, checked against `boot.mjs`):
  - A reload finds what the GPU process still has in memory: the 6 MiB last used or written.
  - A start in a Chrome that has been open 5.5 minutes or more, and any start on Mac and Linux, finds what was written
    last: the disk cache then trims to 5 MiB as it is written, oldest first.
  - A start in a Chrome opened less than 5.5 minutes ago, on Windows, finds what was written first: nothing is trimmed
    yet, and the start loads the newest first, each past 6 MiB pushing out the earliest loaded.

  So the page writes what Begin waits longest for at both ends. Begin's shaders compile first and the rest starts only
  once they have landed (`Engine._compile`); and once a visit has compiled its shaders, the nineteen dearest (`KEPT`, 3.6
  MB) are compiled again behind the world as another writing (`rewritten` in `src/wgslparts.js`, numbered in localStorage
  as `tidemote.shaders.kept`), and so are the last written too (`Engine._keepShaders`). Chrome knows each
  step of a compile by what the step before it made (the WGSL, its HLSL, its bytecode), so a comment changed, or a
  variable never read, left the dear steps the same entries with a new date, lost from the other end: a writing differs
  by a test its compiler can neither answer nor drop (whether a buffer's length squares to a number no square is). A start asks
  for the first of them under the last two numbers and goes on with whichever the cache has (`Engine._pickGen`). It costs
  about 35 s of one core's time on a visit that compiled much, two at a time behind the world; not on phones (2 MiB in
  all) nor in Firefox (nothing is kept).
- The clear itself cannot be counted on: Chrome 159 tries out leaving shader caches alone when a page asks
  (`DisablePartialStorageCleanupForGPUDiskCache`, off by default, on for some profiles), and there the old version's
  shaders stay until the cache trims them.

The desktop app was measured with `runs/perf/cpu/boot-read.mjs`, also a one-off outside the repo (it reads
`__tidemote.boot` from an app started with `--remote-debugging-port`, attaching after it started:
Playwright's own launch attaches DevTools early and changes the cache's keys).

## Error reports

The page reports its own errors to Sentry as on the web (docs/error-reports.md); `errors.js` reports the rest from
the main process with `@sentry/electron`'s main-process SDK (`dependencies` in `desktop/package.json`): uncaught
exceptions and rejections there, and native crashes through Electron's `crashReporter` (a renderer, the GPU process
or a utility process gone, each with its minidump; a crash of the main process is found and sent at the next launch,
with what was known then). It starts first thing in `main.js`, before any child process.

- Only the SDK's main half, with its integrations chosen in `errors.js` (minidumps, uncaught errors, child-process
  exits, Electron's breadcrumbs and context, `normalizePaths`): nothing is injected into the page (no preload, and
  `IPCMode.Classic`, so no custom protocol beside `app://`), so a page error is reported once, by the page's own
  `@sentry/browser`. No sessions, screenshots, local variables or IP; `reporting.js` writes the home folder `~` and
  cuts the page's `#k=`/`#c=` from every string.
- The same DSN, release and environment as the page: `scripts/stage.mjs` writes the page build's
  (`sentryConfig` in `build.mjs`, from `SENTRY_RELEASE` and `SENTRY_ENVIRONMENT` in CI) as `page/sentry.json`;
  without it (or `null`, `SENTRY_DSN=off`) the main process reports nothing. An unpackaged app (`npm start`)
  reports as `development`.
- Tags: `app: desktop`, `process: main|renderer|gpu|utility` (the page's own: `renderer`), and the storefront as
  `dist` and `store`: `steam` (Steam's `SteamAppId`/`SteamGameId`, or installed under `steamapps/`), `itch` (the
  itch app's `itch/apps/`), else `direct`. One archive serves every store, so it is told at run time
  (`storeOf` in `reporting.js`); the page asks `reports.info()` for it.
- The choice: the page calls `reports.set(on)` as it starts and whenever the viewer changes it; `errors.js` keeps
  it in `userData/reports.json` (`{ "on": false }` off; missing means on, as the page's default). At launch, off
  means the SDK and the crash reporter never start (no minidump is written); turned off while running, the client
  is disabled and `beforeSend` drops everything (minidumps found are deleted unsent); turned on while running, the
  SDK starts then, and crashes of processes started before it are caught from the next launch.
- An app driven by a script or debugger (`--remote-debugging-port`, `--inspect`: Playwright's launch,
  `launch-check.mjs`, `smoke.mjs`) never reports, as an automated browser's page never does.
- `@sentry/node` depends on Sentry's bundler plugins, their CLI and a parser with a native addon per OS, which the
  app never loads: `scripts/package.mjs` leaves them out (a universal Mac build could not merge the addon), along
  with every package's source maps and type declarations. If `@sentry/electron` is missing altogether, `errors.js`
  says so on the console and the app runs as before.
- Electron's own frames in a minidump symbolicate from Sentry's built-in Electron symbol server (docs/release.md,
  Setting up Sentry); Tidemote ships no native code of its own.

## Switches

- `enable-unsafe-webgpu` everywhere: the page is local and never loads remote content, so WebGPU
  skips Chrome's GPU blocklist.
- Linux: `enable-features=Vulkan` and `ignore-gpu-blocklist`, since Chrome has not turned WebGPU on
  by default for every Linux GPU (the same path the headless gate uses).

`electron . -- --k '{...}'` passes `DEFAULT_K` overrides as the page's `#k=` hash.

## Status (2026-10-26, updated 2026-12-12)

- Windows x64: packaged with Electron 45.1.0 (Chrome 156) and run on the RTX 4070 Ti: WebGPU on
  NVIDIA, 3.35M particles by the page's own calibration, no console errors. The unpacked app is
  about 370 MB (the executable alone 236 MB); Steam compresses depots.
- Linux and macOS: built for every push to main by CI and launch-checked there on software GPUs
  (docs/release.md, 2026-12). Not yet run on a real Steam Deck (AMD, RADV) as a native build; macOS
  still needs signing and notarization.
- Steam (steamworks.js 0.4.0), checked as Spacewar on Windows when the SDK still loaded in the main
  process: status (Cloud on), a save as files with its preview, read back and deleted, the achievement
  call refused for an id Spacewar lacks. Not yet run: a Workshop upload or download, an achievement Steam
  accepts (both need Tidemote's own app id and its Steamworks setup above).
- The Steam helper (2026-11-20): a Linux package's launch check passes. The helper starts as its own
  process from `app.asar.unpacked`, loads the addon and reports Steam not running, and the app's process
  never maps `steam_api`. Not yet run with Steam: `smoke.mjs --steam 480` on Windows, and Steam
  in a helper process above.
- Timed against Chrome (2026-10-26, `tools/perf/bench.mjs --electron EXE`, the baseline plan, three
  alternating rounds each on an RTX 4070 Ti at the same canvas size): the same within noise, frame
  rates, GPU time, the step and every pass, in both the 1M and 4M worlds. The desktop app neither gains
  nor loses anything over the browser. One load in three of the 4M world, in either, runs a step half
  as slow again (`matterMain` 1.8 → 6.8 ms, `lifeMain` 6 → 7.7), whatever the climate: not yet traced.
- The icon (2026-12-06, after the two waves of 2026-11-12): the Genome Dial, a darkfield cell in a
  hairline reticle whose 60 ticks are its genome as a radial barcode, two mutated in orange, in
  `desktop/icon/icon.svg`, and `icon-small.svg` (20 heavier ticks) for 32 px and under, also the site's
  favicons. `npm run icon` in `desktop/` renders `icon.png` (512, the window's on Linux), `icon.ico`
  (16 to 256, the executable's and the window's on Windows), `icon.icns` (16 to 1024, the Mac bundle's)
  the web app's `site/icon-*.png` and `apple-touch-icon.png` (full-bleed), and the site's favicons at
  its root (`favicon.svg`, `favicon-48.png`, `favicon-96.png`, `favicon.ico` of 16 to 48, all from
  `icon-small.svg`; Google Search shows only a favicon it can fetch, a multiple of 48 px) from them; all are
  committed, so builds need no renderer. The packager
  embeds the `.ico`/`.icns` (`icon` in `scripts/package.mjs`), `main.js` hands the window its own.
  Steam's library and client art is still to make (Releasing on Steam below, with everything else
  open).

## Releasing on Steam: what is left, in order

What the code needs is above; this is the path from here to a store page and a release, with what is
still open on our side. Valve's own pages are the authority for their rules and timings (checked
2026-10-27): [Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding),
[Release Process](https://partner.steamgames.com/doc/store/releasing),
[Coming Soon](https://partner.steamgames.com/doc/store/coming_soon),
[Review Process](https://partner.steamgames.com/doc/store/review_process),
[Uploading to Steam](https://partner.steamgames.com/doc/sdk/uploading).

1. **Steamworks account and app id.** Join the Steamworks partner program (identity, bank and tax
   forms; onboarding takes a few weeks) and pay the Steam Direct fee for Tidemote ($100, recouped
   once the game has earned $1,000). There is a 30-day wait between paying it and the first release,
   so this starts the clock. The fee gives the app id.
2. **Wire in the app id.** `APP_ID` in `desktop/steam.js`; run `smoke.mjs --steam APPID` against a
   packaged build. Then the parts only a real app id can check: a Workshop upload and download, and an
   achievement Steam accepts.
3. **Steamworks configuration**, each described above: Steam Cloud (quota, the Auto-Cloud roots),
   Workshop (ISteamUGC file transfer on), Stats & Achievements (the list in `src/achievements.js`,
   names, descriptions, an achieved and an unachieved icon for each), the depots (one per OS) and a
   launch option per OS pointing at the executable.
4. **Builds through SteamPipe.** Done in CI: `.github/workflows/desktop.yml` writes the build
   scripts (`desktop/scripts/steam-build.mjs`) and uploads every OS's build with `steamcmd` to the
   private `dev` branch for pushes to main and `staging` for tags, once the repository's Steam
   variables and secrets exist (docs/release.md, Setting up Steam). Setting a build live on the
   default branch stays a click in Steamworks.
5. **What the app still lacks** (our work, before the build review):
   - Steam's library and client art (capsules, the library's hero and logo, the client's icon, for
     which `desktop/icon/icon.ico` can serve; Steamworks → Store Assets and Library Assets). The
     window and executable icon is done (Status).
   - Steam Deck Touchscreen: **Touch API Pass-through**, or the Deck's touchscreen reaches the game as one emulated
     mouse pointer (docs/controller.md, Touch on the Deck).
   - Linux, for the Steam Deck: a native Linux package (Vulkan switches already set, see Switches),
     run on a real Deck (AMD, RADV): controls without a mouse (trackpads, touch, the on-screen
     keyboard for naming), text legible at 1280×800, the frame rate the page picks there. Steam Deck
     Verified review follows from that.
   - Known performance issues, not blockers: one load in three of the 4M world steps slower
     (Status). (`life.genera` no longer grows with a long run: `pruneRecords` in `src/main.js` drops
     the genera and orphan lines no kept species belongs to.)
   - macOS last: signing and notarization.
6. **Store page.** Description, short description, tags, the content survey (age ratings), system
   requirements (a WebGPU-capable GPU: D3D12 on Windows, Vulkan on Linux), price (decided: free or
   $1–2), screenshots, the capsule images in Valve's sizes, and a trailer (`tools/promo`, docs/promo.md, has the
   tab-capture pipeline and the chosen track). Mark it ready for review: Valve takes 3–5 business days
   and asks for at least 7. The store page must pass before the build can be submitted.
7. **Coming Soon.** Once the page is approved, publish it as Coming Soon. A new game's page must be
   public at least two weeks before release, and a release date within 14 days can no longer be moved
   without asking Valve. Wishlists start here.
8. **Build review.** Upload a mostly final build to the default branch, finish the build checklist,
   and mark it ready for review (3–5 business days; plan for 7). Updates can still go up during and
   after the review.
9. **Release.** Approved games do not release themselves: press Release App, then Publish Now, in
   Steamworks. Later updates go up through SteamPipe the same way; the web version at tidemote.com
   stays free alongside.
