// Drives the menu's Send feedback on the built page (src/main.js gameMenu feedback_, src/reports.js sendFeedback;
// docs/error-reports.md, Feedback): the row opens the page, Send waits for words, a kind and the words go into the
// report with the device, the GPU and the world, a profile, a picture of the view and the world are attached when asked, and the page goes back to the menu.
// An automated browser sends nothing: the report is kept as globalThis.__tidemoteFeedback, which this reads.
//   npm run build && tools/gpu-node.sh tools/feedback-check.mjs [--out DIR for screenshots]
//   (on Linux without a display: TIDEMOTE_VK=1 tools/capped.sh node tools/feedback-check.mjs; without a GPU, --chromium)
import fs from 'node:fs'; import path from 'node:path';
import { openPage } from './lib/inputpage.mjs';
const outAt = process.argv.indexOf('--out'), out = outAt > 0 ? process.argv[outAt + 1] : null;
if (out) fs.mkdirSync(out, { recursive: true });

const { page, check, done, T } = await openPage({ size: { width: 1366, height: 768 }, max: 4096, browser: process.argv.includes('--chromium') ? 'chromium' : 'chrome' });
const shot = (name) => out && page.screenshot({ path: path.join(out, `${name}.png`) });
const q = (s) => page.locator(`#gmenu ${s}`);

await page.keyboard.press('Escape'); // (the menu, once nothing else is open)
await page.waitForSelector('#gmenu:not([hidden])', { timeout: 5000 });
const row = q('[data-g="feedback"]');
if (!check('the menu has Send feedback', await row.count() === 1)) await done();
await row.click();
check('its page opens, the message box focused', await T(() => document.getElementById('gmenu').dataset.page === 'feedback' && document.activeElement?.id === 'fb-text'));
check('Send waits for words', await q('[data-o="fb-send"]').isDisabled());
await q('[data-o="fb-kind"][data-v="performance"]').click();
check('a kind is chosen', await q('[data-o="fb-kind"][data-v="performance"]').getAttribute('aria-pressed') === 'true');
// (a chip pressed keeps focus, as every menu control does: the box clicked, as a visitor would)
await q('#fb-text').click();
await page.keyboard.type('Frames stutter when I zoom in.');
check('typing keeps focus in the box', await T(() => document.activeElement?.id === 'fb-text'));
check('Send follows the words', !(await q('[data-o="fb-send"]').isDisabled()));
await q('#fb-email').fill('someone@example.com');
const canProfile = await q('[data-o="fb-profile"]').count() > 0;
if (canProfile) await q('[data-o="fb-profile"][data-v="1"]').click();
await q('[data-o="fb-view"][data-v="1"]').click();
await q('[data-o="fb-world"][data-v="1"]').click();
await shot('feedback-laptop');
await q('[data-o="fb-send"]').click();
await page.waitForFunction(() => globalThis.__tidemoteFeedback, null, { polling: 200, timeout: 20000 }).catch(() => {});
const r = await T(() => globalThis.__tidemoteFeedback);
check('a report is made', !!r);
if (r) {
  check('its message leads with the kind', r.params.message === '[performance] Frames stutter when I zoom in.', r.params.message);
  check('its email', r.params.email === 'someone@example.com');
  check('its tags', r.tags['feedback.kind'] === 'performance' && r.tags.app === 'web', JSON.stringify(r.tags));
  check('its device', /Chrome/.test(r.contexts.device?.userAgent || '') && r.contexts.device.cores > 0, JSON.stringify(r.contexts.device));
  check('its world and GPU', r.contexts.world?.particles > 0 && !!r.contexts.gpu?.name, JSON.stringify({ world: !!r.contexts.world, gpu: r.contexts.gpu?.name }));
  check('no address with a hash or query', !/[?#]/.test(r.params.url), r.params.url);
  if (canProfile) check('the profile attached', r.attachments.some((a) => a.filename === 'profile.json' && a.bytes > 100), JSON.stringify(r.attachments));
  else console.log('     (no timestamp queries here: no profile to attach)');
  check('the view attached', r.attachments.some((a) => a.filename === 'view.jpg' && a.bytes > 1000), JSON.stringify(r.attachments));
  check('the world attached', r.attachments.some((a) => a.filename === 'world.tidemote' && a.bytes > 1000), JSON.stringify(r.attachments));
  check('what was attached is said', (r.contexts.attached?.files || []).length === r.attachments.length && !r.contexts.attached.left, JSON.stringify(r.contexts.attached));

}
await page.waitForFunction(() => document.getElementById('gmenu').dataset.page === 'root', null, { timeout: 5000 }).catch(() => {});
check('back on the menu, on its row', await T(() => document.getElementById('gmenu').dataset.page === 'root' && document.activeElement?.dataset.g === 'feedback'));

// at a phone's size, the page fits (the Lab, open at a laptop's size, would cover the whole screen there: folded
// first, with the menu closed so K reaches it)
await page.keyboard.press('Escape');
if (await T(() => document.body.classList.contains('lab-open'))) await page.keyboard.press('k');
check('the Lab folded', !(await T(() => document.body.classList.contains('lab-open'))));
await page.setViewportSize({ width: 360, height: 640 });
await page.keyboard.press('Escape');
await page.waitForSelector('#gmenu:not([hidden])', { timeout: 5000 });
await row.click();
check('its page opens at a phone\'s size', await T(() => document.getElementById('gmenu').dataset.page === 'feedback'));
await page.waitForTimeout(300);
const fit = await T(() => {
  const p = document.getElementById('gmenu').getBoundingClientRect();
  const over = [...document.querySelectorAll('#gmenu *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < p.left - 1 || r.right > p.right + 1); }).length;
  return { inView: p.top >= 0 && p.bottom <= innerHeight && p.left >= 0 && p.right <= innerWidth, over };
});
check('fits a phone', fit.inView && !fit.over, JSON.stringify(fit));
// Send within the panel's view without scrolling, over nothing (the dock below the panel, a flash)
const send = await T(() => {
  const b = document.querySelector('#gmenu [data-o="fb-send"]').getBoundingClientRect(), sc = document.getElementById('gm-body').getBoundingClientRect();
  const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  return { inPanel: b.top >= sc.top && b.bottom <= sc.bottom + 1, onTop: !!top?.closest('[data-o="fb-send"]') };
});
check('Send shows without scrolling at a phone\'s size', send.inPanel && send.onTop, JSON.stringify(send));
await shot('feedback-phone');

// a frame that throws: the error screen offers feedback, which carries the error and its stack and names the error
// report's event (none here: an automated browser starts no error reports)
await page.setViewportSize({ width: 1366, height: 768 });
await page.keyboard.press('Escape');
await T(() => { const e = __tidemote.eng, f = e.frame; e.frame = function () { e.frame = f; throw new Error('feedback-check: a frame broken on purpose'); }; });
await page.waitForSelector('#nogpu:not([hidden])', { timeout: 10000 });
const open = page.locator('#nogpu .crash-fb > button');
check('the error screen offers feedback', await open.isVisible());
await open.click();
check('its box focused', await T(() => document.activeElement?.id === 'crash-fb-text'));
await page.keyboard.type('I was zooming in.');
await shot('crash-feedback');
await T(() => { delete globalThis.__tidemoteFeedback; });
await page.locator('#nogpu .crash-fb-send').click();
await page.waitForFunction(() => globalThis.__tidemoteFeedback, null, { polling: 200, timeout: 10000 }).catch(() => {});
const c = await T(() => globalThis.__tidemoteFeedback);
check('a crash report is made', c?.params.message === '[crash] I was zooming in.' && c.tags['feedback.kind'] === 'crash', JSON.stringify(c?.params));
check('it carries the failure', c?.contexts.failure?.id === 'err.stopped' && /broken on purpose/.test(c.contexts.failure.message) && /feedbackcheck|feedback-check|frame/.test(c.contexts.failure.stack || ''), JSON.stringify(c?.contexts.failure)?.slice(0, 300));
check('the stack attached', c?.attachments.some((a) => a.filename === 'error.txt' && a.bytes > 50), JSON.stringify(c?.attachments));
check('it says it was sent', /Thank you/.test(await page.textContent('#nogpu .crash-fb-status')));
await done();
