// Картинки из тех же пластилиновых спрайтов, что и на сайте (рисует сама страница):
//   node tools/render.mjs  -> assets/img/sun-dots-{600,900,1300}.webp, assets/favicon-32.png, assets/apple-touch-icon.png
// Сервер должен работать (конфиг vesnushki, порт 8466).
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import sharp from 'sharp';
const URL = process.env.URL || 'http://localhost:8466/';
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'vs-')), { channel: 'chrome', headless: true, viewport: { width: 1200, height: 800 } });
const page = ctx.pages()[0];
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.VS && window.VS.ball);
const png = await page.evaluate(async () => {
  const data = await (await fetch('assets/sun.json')).json();
  const S = 1300, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); const K = 64 / 51;
  const rnd = VS.rand(2026);
  for (const [x, y, r, ci] of data.d) {
    const v = (rnd() * 4) | 0; rnd(); // тот же порядок, что в sun.js не важен — варианты случайные
    const D = (r / 1000) * S * 2 * K;
    g.drawImage(VS.ball(data.pal[ci], v, 'fx', 96), (x / 1000) * S - D / 2, (y / 1000) * S - D / 2, D, D);
  }
  const out = { sun: c.toDataURL('image/png') };
  const f = document.createElement('canvas'); f.width = f.height = 180; f.getContext('2d').drawImage(VS.ball('#B5561F', 3, 'dom', 180), 0, 0);
  out.icon = f.toDataURL('image/png');
  return out;
});
const buf = (u) => Buffer.from(u.split(',')[1], 'base64');
for (const w of [1300, 900, 600]) await sharp(buf(png.sun)).resize(w, w).webp({ quality: 72, alphaQuality: 80, effort: 6 }).toFile(`assets/img/sun-dots-${w}.webp`);
await sharp(buf(png.icon)).resize(180, 180).png().toFile('assets/apple-touch-icon.png');
await sharp(buf(png.icon)).resize(32, 32).png().toFile('assets/favicon-32.png');
fs.writeFileSync('raw/sun-render.png', buf(png.sun));
console.log('ok');
await ctx.close();
