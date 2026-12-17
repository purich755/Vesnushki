// og-картинка 1200x630 из живой страницы (те же шрифты и спрайты): node tools/og.mjs -> assets/og.jpg
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import sharp from 'sharp';
const URL = process.env.URL || 'http://localhost:8466/';
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'vs-')), { channel: 'chrome', headless: true, viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
const page = ctx.pages()[0];
await page.goto(URL, { waitUntil: 'load' });
await page.evaluate(async () => {
  await document.fonts.ready;
  const d = document.createElement('div');
  d.id = 'og';
  d.style.cssText = 'position:fixed;left:0;top:0;width:1200px;height:630px;z-index:999;background:#F8B698;overflow:hidden;font-family:var(--body);color:#43200F';
  const mit = (n, l, t, w, r) => `<img src="assets/img/mitten-${n}.webp" style="position:absolute;left:${l}px;top:${t}px;width:${w}px;transform:rotate(${r}deg);filter:drop-shadow(0 14px 10px rgb(120 50 0 / .45))">`;
  d.innerHTML = `
    <img src="assets/img/sun-dots-900.webp" style="position:absolute;right:-170px;top:-120px;width:820px;height:820px">
    <div style="position:absolute;left:64px;top:70px;width:560px">
      <div class="logo" style="font-size:118px;line-height:1;display:block">${document.querySelector('.logo span').innerHTML}</div>
      <p style="margin-top:22px;font-size:30px;line-height:1.3;font-weight:500">Частный детский сад<br>в Московском микрорайоне Краснодара</p>
      <p style="margin-top:22px;font-size:26px;font-weight:600;color:#96103F">Карякина, 25. Экскурсия бесплатно</p>
    </div>
    ${mit('03', 60, 400, 170, -8)}${mit('07', 230, 430, 160, 6)}${mit('11', 395, 405, 165, -4)}${mit('09', 560, 440, 150, 9)}`;
  document.body.appendChild(d);
  await Promise.all([...d.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
});
await page.waitForTimeout(400);
const buf = await page.locator('#og').screenshot();
await sharp(buf).jpeg({ quality: 86, mozjpeg: true }).toFile('assets/og.jpg');
console.log('assets/og.jpg');
await ctx.close();
