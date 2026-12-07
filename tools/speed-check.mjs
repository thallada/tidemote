// Runs the built page (or --url) through every kind of speed in Chrome on the GPU, long exposure on and off: real time,
// a coarse speed, Fast and Max (the last two draw the held image between world draws, pHold), and fails on any WebGPU
// error. An invalid bind group drops every frame that uses it whole, its steps with it: the screen goes black, the
// speed reads far past what the GPU can do and the particles drift out of place (holdU left at 32 bytes when fsReproj's
// uniforms grew to 48, 2026-12-07). Also checks the clock keeps step with real time when it should.
//   npm run build && tools/gpu-node.sh tools/speed-check.mjs [--url https://BRANCH.tidemote.com/]
import fs from "node:fs"; import path from "node:path"; import http from "node:http";
import { chromium } from "playwright-core";
import { launchOptions } from "./lib/browser.mjs";
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
let url = arg("url", null), server = null;
if (!url) {
  server = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html" }); fs.createReadStream(path.resolve("dist/tidemote.html")).pipe(r); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/`;
}
const browser = await chromium.launch(launchOptions({ args: ["--enable-unsafe-webgpu", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"], headless: true }));
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { localStorage.setItem("tidemote.sound", JSON.stringify({ on: false })); });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push(e.message));
await page.goto(url);
await page.waitForTimeout(3000);
await page.keyboard.press("Enter");
await page.waitForFunction(() => globalThis.__tidemote?.state?.phase === "running", null, { timeout: 180000, polling: 500 });
await page.evaluate(() => { globalThis.__errs = []; const d = globalThis.__tidemote.eng.device; d.addEventListener("uncapturederror", (ev) => globalThis.__errs.push(ev.error.message)); d.lost.then((i) => globalThis.__errs.push("device lost: " + i.message)); });
let bad = 0;
for (const trails of [0.9, 0]) {
  for (const speed of [1, 8, "fast", Infinity]) {
    const r = await page.evaluate(async ([trails, speed]) => {
      const T = globalThis.__tidemote; T.eng.settings.trails = trails; T.setSpeed(speed === "max" ? Infinity : speed);
      const n0 = globalThis.__errs.length, t0 = T.eng.simTime;
      await new Promise((r) => setTimeout(r, 3000));
      return { errs: globalThis.__errs.slice(n0), dt: T.eng.simTime - t0 };
    }, [trails, speed === Infinity ? "max" : speed]).catch((e) => ({ errs: [e.message], dt: 0 }));
    const ok = !r.errs.length && (speed !== 1 || (r.dt > 2 && r.dt < 4));
    if (!ok) bad++;
    console.log(`${ok ? "ok  " : "FAIL"} trails ${trails} speed ${speed}: ${r.dt.toFixed(1)} s simulated in 3 s${r.errs.length ? `, ${r.errs.length} WebGPU errors, first: ${r.errs[0].split("\n").slice(0, 2).join(" ")}` : ""}`);
  }
}
if (errs.length) { bad++; console.log("FAIL page errors:", errs.slice(0, 3).join(" | ")); }
await browser.close(); server?.close();
console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
