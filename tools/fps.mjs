// FPS при замедлении CPU: node tools/fps.mjs <width> [rate=4]  — настоящее окно (headless троттлит rAF)
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const w = +(process.argv[2] || 1440), rate = +(process.argv[3] || 4);
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'vs-')), { channel: 'chrome', headless: false, viewport: { width: w, height: w >= 1000 ? 900 : 800 }, isMobile: w < 700, hasTouch: w < 700,
  args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion'] });
const page = ctx.pages()[0];
await page.goto('http://localhost:8466/', { waitUntil: 'load' }); await page.waitForTimeout(2000);
const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
const measure = (name, fn) => page.evaluate(async ([fnSrc]) => {
  const frames = []; let last = performance.now(), run = true;
  const tick = (t) => { frames.push(t - last); last = t; if (run) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  await (new Function('return (' + fnSrc + ')()'))();
  run = false; const f = frames.slice(3); const avg = f.reduce((a, b) => a + b, 0) / f.length; const p95 = [...f].sort((a, b) => a - b)[Math.floor(f.length * .95)];
  return { fps: +(1000 / avg).toFixed(1), p95ms: +p95.toFixed(1), n: f.length };
}, [fn.toString()]).then((r) => console.log(name, JSON.stringify(r)));
const scrollSeg = (a, b, ms) => `async () => { const t0 = performance.now(); await new Promise((res) => { const s = (t) => { const k = Math.min(1, (t - t0) / ${ms}); const y = (${a} + (${b} - ${a}) * k) * innerHeight; window.__lenis ? __lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); k < 1 ? requestAnimationFrame(s) : res(); }; requestAnimationFrame(s); }); }`;
await measure('солнце: разлёт', eval(scrollSeg(0, 1.1, 2500)));
await measure('солнце: сборка', eval(scrollSeg(1.1, 0, 2500)));
await page.evaluate(() => { const y = document.getElementById('mittens').getBoundingClientRect().top + scrollY; __lenis ? __lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); }); await page.waitForTimeout(500);
await measure('спираль', () => new Promise((r) => setTimeout(r, 2500)));
const hy = await page.evaluate(() => (document.getElementById('holiday').getBoundingClientRect().top + scrollY - 400) / innerHeight);
await measure('ласточки + скролл', eval(scrollSeg(hy, hy + 0.8, 1500)));
const ly = await page.evaluate(() => (document.getElementById('teacher').getBoundingClientRect().top + scrollY - 600) / innerHeight);
await measure('параллакс фото воспитателя', eval(scrollSeg(ly, ly + 1, 1500)));
await ctx.close();
