# Error reports

The page can send error reports to [Sentry](https://sentry.io): uncaught errors and unhandled rejections, every error screen (`fail` in `src/main.js`: a world that stopped, a failed compile or load, the GPU device lost) and GPU errors nothing caught (`uncapturederror`, each message once), with breadcrumbs (clicks, console lines, the page's start) and what the page knows of the GPU (the adapter's vendor and architecture), the browser and the world (particles, speed, settings). Only errors: no sessions, tracing or replay, nothing sent while everything works, no IP kept, no cookies or headers, and every address bare of its query and hash (a `#c=` card, `#k=` tunables). `src/reports.js` runs it, `src/sentry-client.js` is the SDK's part (bundled minified on its own), and `src/telemetry.js` the pure rules (the viewer's choice, scrubbing; `test/telemetry.test.js`).

They are optional and on by default: **Settings → Performance → Error reports** and the opening screen's **Send error reports** checkbox hold the same choice, kept in `localStorage` as `tidemote.reports` (apart from the view's preferences, so a new preferences version never turns them back on). Off, the client never starts, or closes at once. Automated browsers (`navigator.webdriver`: the headless tools and checks) never report, and a page on localhost or opened from a file reports as `development`.

Reports on the web carry `dist` `web`. The desktop app's page reports the same way (tags `app: desktop`,
`process: renderer`), and its main process reports what the page cannot: its own uncaught errors and native
crashes with their minidumps (`desktop/errors.js`, `@sentry/electron`; the pure rules in `desktop/reporting.js`,
`test/desktop-reporting.test.js`). Both tag the storefront (`steam`, `itch` or `direct`), and the page hands the
viewer's choice to the main process so it holds from the next launch's first moment. The details are in
[desktop.md](desktop.md), Error reports.

## Feedback

The menu's **Send feedback** (shown wherever the build can report) sends what the viewer writes to the same Sentry project as [User Feedback](https://docs.sentry.io/product/user-feedback/), into its Feedback inbox rather than its issues: a kind (bug, performance, idea, other; the tag `feedback.kind`, and the message's lead, `[bug] ...`), the words (up to 4,000 characters), an email only if the viewer types one, and, when **Include a performance profile** is on, three seconds measured as Send is pressed (Copy profile's JSON, `measureProfile` in `src/main.js`) attached as `profile.json` (with `paused`: a paused world's three seconds time drawing alone, and its one step breakdown steps it a tick, as Copy profile does). Three more, each off until chosen: **a picture of the view** (`view.jpg`: the world's canvas the next frame it is drawn, so the in-world notes but none of the page's panels), **a screenshot of the window** in the desktop app (`window.jpg`: `window:capture`, Electron's `capturePage`, with the menu and any flash hidden for it; a browser cannot take its own panels without asking to share the screen), and **this world** (`world.tidemote`, a save made as Send is pressed, `worldFile`). Sentry drops a report over 20 MB as sent and a save is gzipped already, so what goes with a report stays under 18 MB: a world of more than about 2.2M particles (8 to 9 bytes each) is not offered, and over the limit the world, then the pictures, are left out and the report says so (its `attached` context lists what went and what was left). Attachments count against the plan's attachment quota (1 GB a month on Team). Each report carries what an error report would say: the GPU, the world and its settings (`describeWorld`), the app, store and release, and a `device` context (user agent, platform, cores, memory, screen, input). Feedback goes whether error reports are on or off, since the viewer pressed Send; with them on, their breadcrumbs go too.

It is sent by a client of its own (`sendFeedback` in `src/sentry-client.js`: no integrations, closed once Sentry answers) so it never starts error reporting, and the page says whether Sentry took it (a 2xx) or why not. One page sends five at most. Sentry's own spam filter and rate limits apply to the inbox; a report worth tracking can be turned into a GitHub issue from Sentry (its GitHub integration). An automated browser sends nothing: the report is kept as `globalThis.__tidemoteFeedback`, which `tools/feedback-check.mjs` drives and reads.

Nothing here posts to GitHub directly: creating an issue needs a token with write access, which any page or app shipped to visitors would give away, and issues are public.

Every build sends them to Tidemote's Sentry project (org `hallada`, project `tidemote`, US region): its DSN is the default in `build.mjs` (`SENTRY_DSN_DEFAULT`; a browser's DSN is public by design, it only lets events in). `npm run build` (and `build:site`, `desktop/scripts/stage.mjs`) reads:

| Variable | What it does |
| --- | --- |
| `SENTRY_DSN` | another project's DSN; `off` builds a page with no Sentry code at all and neither choice shown |
| `SENTRY_RELEASE` | the release (default `tidemote@VERSION+COMMIT`, `VERSION` from `desktop/package.json`) |
| `SENTRY_ENVIRONMENT` | the environment (default `production`, or `preview` on a Cloudflare preview branch) |
| `SENTRY_AUTH_TOKEN` | sends the release to Sentry with its commits and source map (an organization token, or a personal one with Project: Read & Write and Release: Admin) |
| `SENTRY_ORG`, `SENTRY_PROJECT` | where it is uploaded (default `hallada`, `tidemote`) |

The build also writes the bundle and its source map to `dist/sentry/` (ignored by git, never copied into `site/` or the page): the page's script is inline, so a report's frames are renamed `app:///tidemote.js` and counted from the script's first line, and matched to the map by a debug id derived from the bundle (`build.mjs`). With `SENTRY_AUTH_TOKEN` set, or `node build.mjs --upload` (`npm run build:release`: the `sentry` CLI's own login, `sentry auth login`), the build sends the release (`releaseSteps` in `build.mjs`, `@sentry/cli` 4): `sentry release create`, `release set-commits --auto` (the commits since the last release, through Sentry's GitHub integration, which gives each issue its suspect commits; without the integration the CLI falls back to the checkout's history), `sourcemap upload` of that folder, `release finalize`, and on CI (`CI`, `WORKERS_CI`) a `release deploy` to its environment. Otherwise it sends nothing; a step that fails is said, the rest go on, and the build never fails for Sentry. To have them sent:

- **tidemote.com**: in Cloudflare → Workers → tidemote → Settings → Build → Variables, add `SENTRY_AUTH_TOKEN` as a secret.
- **The desktop app**: in GitHub → Settings → Secrets and variables → Actions, add the secret `SENTRY_AUTH_TOKEN`; `.github/workflows/desktop.yml` names the release `tidemote@` plus the app's version (environment `desktop-dev` for pushes to main, `desktop` for tags) and sends the release from the Linux job. `desktop/scripts/stage.mjs` writes the page build's DSN, release and environment beside it as `page/sentry.json`, which the main process reports with, so both halves share them. The app's page is served from `app://tidemote`, so the project's Allowed Domains (Sentry → Project → Settings → Security & Privacy) must allow `*` or include `app://tidemote` beside `tidemote.com` (the main process's reports carry no origin).
- **Testing locally**: `npm run build` and open the page from a server; a page on localhost reports as `development`.

Setting up the tokens, the GitHub integration for suspect commits and native crash symbols is in
[release.md](release.md), Setting up Sentry.
