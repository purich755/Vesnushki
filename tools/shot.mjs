// Скриншоты: node tools/shot.mjs <width> <out-prefix> [targets...]
//   target: "#id" | "#id+300" | "y:1200" | "p:0.5" (доля 90vh — момент разлёта солнца) | "full"
//   env URL, DPR, RM=1 (reduced motion), H (высота окна), WAIT (мс после прокрутки), EVAL (код перед снимком)
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [W = '1440', out = 'screenshots/s', ...targets] = process.argv.slice(2);
const w = +W, h = +(process.env.H || (w >= 1000 ? 900 : 844));
const URL = process.env.URL || 'http://localhost:8466/';
fs.mkdirSync(path.dirname(out), { recursive: true });
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'vs-')), {
  channel: 'chrome', headless: true, viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DPR || 1),
  isMobile: w < 700, hasTouch: w < 700, reducedMotion: process.env.RM ? 'reduce' : 'no-preference',
});
const page = ctx.pages()[0];
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errs.push('console: ' + m.text()));
page.on('requestfailed', (r) => errs.push('failed: ' + r.url()));
page.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
await page.goto(URL, { waitUntil: 'load' });
await page.waitForTimeout(1800);
const go = async (t) => {
  if (t === 'full' || !t) return;
  let y;
  if (t.startsWith('y:')) y = +t.slice(2);
  else if (t.startsWith('p:')) y = await page.evaluate((k) => innerHeight * .9 * k, +t.slice(2));
  else { const [sel, off] = t.split('+'); y = await page.evaluate(([sel, off]) => document.querySelector(sel).getBoundingClientRect().top + scrollY + (+off || 0), [sel, off || 0]); }
  // прокрутка шагами, чтобы проснулись ленивые картинки и одноразовые появления
  await page.evaluate(async (y) => {
    const step = (yy) => (window.__lenis ? window.__lenis.scrollTo(yy, { immediate: true, force: true }) : scrollTo(0, yy));
    const from = scrollY, n = Math.max(1, Math.ceil(Math.abs(y - from) / 500));
    for (let i = 1; i <= n; i++) { step(from + ((y - from) * i) / n); await new Promise((r) => setTimeout(r, 60)); }
  }, y);
  await page.waitForTimeout(+(process.env.WAIT || 1500));
};
let i = 0;
for (const t of (targets.length ? targets : ['y:0'])) {
  await go(t);
  if (process.env.EVAL) { await page.evaluate(process.env.EVAL); await page.waitForTimeout(900); }
  const f = `${out}-${String(++i).padStart(2, '0')}.png`;
  if (t === 'full') {
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); window.__lenis && window.__lenis.scrollTo(y, { immediate: true, force: true }); await new Promise((r) => setTimeout(r, 120)); } });
    await page.waitForTimeout(1500);
  }
  await page.screenshot({ path: f, fullPage: t === 'full' });
  console.log(f);
}
const ow = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
console.log('scrollWidth/innerWidth', ow.join('/'));
if (errs.length) console.log([...new Set(errs)].join('\n'));
await ctx.close();
