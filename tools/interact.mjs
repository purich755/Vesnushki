// Самопроверка: node tools/interact.mjs <width> [--rm]   (сервер vesnushki на 8466)
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const w = +(process.argv[2] || 1440), RM = process.argv.includes('--rm');
const URL = process.env.URL || 'http://localhost:8466/';
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'vs-')), {
  channel: 'chrome', headless: true, viewport: { width: w, height: w >= 1000 ? 900 : 800 }, isMobile: w < 700, hasTouch: w < 700,
  reducedMotion: RM ? 'reduce' : 'no-preference', permissions: ['clipboard-read', 'clipboard-write'],
});
const page = ctx.pages()[0];
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
page.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
let ok = 0, bad = 0;
const check = (name, cond, info = '') => { cond ? ok++ : bad++; console.log((cond ? '✓ ' : '✗ ') + name + (info ? '  ' + info : '')); };
const scrollTo = (sel, off = 0) => page.evaluate(([s, o]) => { const y = document.querySelector(s).getBoundingClientRect().top + scrollY + o; window.__lenis ? __lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); }, [sel, off]);
const click = async (sel) => {
  const inView = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 10; }, sel);
  if (!inView) { await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); const y = r.top + scrollY - innerHeight / 2 + r.height / 2; window.__lenis ? __lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); }, sel); await page.waitForTimeout(400); }
  const b = await page.locator(sel).first().boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
};

await page.goto(URL, { waitUntil: 'load' });
await page.waitForTimeout(1500);
check('нет горизонтального скролла', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(await page.evaluate(() => document.documentElement.scrollWidth + '/' + innerWidth)));
check('noindex', await page.evaluate(() => /noindex/.test(document.querySelector('meta[name=robots]').content)));
check('og:image и favicon', await page.evaluate(() => !!document.querySelector('meta[property="og:image"]') && !!document.querySelector('link[rel=icon]')));
check('нет ⚠️ и цен на странице', await page.evaluate(() => !/⚠|₽|руб\.|уточнить|★/.test(document.body.innerText)));
if (!RM) check('канвас солнца живой', await page.evaluate(() => document.querySelector('.hero').classList.contains('is-live')));
else check('reduce: канваса нет, картинка солнца видна', await page.evaluate(() => !document.querySelector('.hero').classList.contains('is-live') && getComputedStyle(document.querySelector('.hero__sun-img')).opacity === '1'));

// солнце: курсор раздвигает шарики (просто не падает), разлёт и приземление в альбом
if (!RM) {
  if (w >= 1000) { const b = await page.locator('[data-sun]').boundingBox(); await page.mouse.move(b.x + b.width * .4, b.y + b.height * .5); await page.waitForTimeout(300); await page.mouse.move(b.x + b.width * .45, b.y + b.height * .55); await page.waitForTimeout(300); }
  check('до разлёта веснушки альбома ждут', await page.evaluate(() => document.getElementById('album').classList.contains('is-waiting')));
  await page.evaluate(() => { const y = innerHeight * 1.05; window.__lenis ? __lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); });
  await page.waitForTimeout(700);
  check('после разлёта веснушки сели в альбом', await page.evaluate(() => !document.getElementById('album').classList.contains('is-waiting')));
}

// альбом
await scrollTo('#album'); await page.waitForTimeout(600);
await click('.frk:nth-of-type(2)'); await page.waitForTimeout(300);
check('клик по веснушке меняет подпись', (await page.textContent('[data-album-cap]')).includes('зарядку'));
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
check('стрелка вправо — следующая', (await page.textContent('[data-album-cap]')).includes('скороговорки'));
await page.keyboard.press('End'); await page.waitForTimeout(200);
check('пустая веснушка с кнопкой «Позвонить»', await page.evaluate(() => !!document.querySelector('[data-album-cap] a[href^="tel:"]')));

// шкафчики
await scrollTo('#lockers', -100); await page.waitForTimeout(2200);
check('три дверцы открылись сами', (await page.locator('.locker__door[aria-expanded="true"]').count()) === 3, String(await page.locator('.locker__door[aria-expanded="true"]').count()));
await click('.locker:nth-child(2) .locker__door'); await page.waitForTimeout(900);
check('клик открывает дверцу', (await page.getAttribute('.locker:nth-child(2) .locker__door', 'aria-expanded')) === 'true');
check('закрытый шкафчик недоступен с клавиатуры (inert)', await page.evaluate(() => document.querySelector('.locker:nth-child(3) .locker__in').hasAttribute('inert')));
const doorsIn = await page.evaluate(() => [...document.querySelectorAll('.locker__door')].every((d) => { const r = d.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }));
check('открытые дверцы не выходят за экран', doorsIn);
await click('.locker:nth-child(2) .locker__ph'); await page.waitForTimeout(400);
check('лайтбокс открылся, фокус на «Закрыть»', await page.evaluate(() => !document.querySelector('[data-lb]').hidden && document.activeElement.matches('[data-lb-close]')));
const cap1 = await page.textContent('[data-lb-cap]'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
check('стрелка листает', cap1 !== (await page.textContent('[data-lb-cap]')));
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
check('Esc закрыл, фокус вернулся', await page.evaluate(() => document.querySelector('[data-lb]').hidden && document.activeElement.matches('.locker:nth-child(2) .locker__ph')));

// наш день: расчёт
const cases = await page.evaluate(() => [[420, 1140], [420, 780], [900, 1140], [480, 810], [540, 1080]].map(([a, b]) => { const r = VS.dayCompute(a, b); return [r.group, r.meals.length, r.text]; }));
check('7–19: полный день, пять раз, поспит', cases[0][0] === 'full' && cases[0][1] === 5 && /дважды погуляет, поспит два часа/.test(cases[0][2]), cases[0][2]);
check('7–13: утренняя, три раза', cases[1][0] === 'morning' && cases[1][1] === 3 && cases[1][2] === 'Три раза поест, погуляет, позанимается', cases[1][2]);
check('15–19: вечерняя, два', cases[2][0] === 'evening' && cases[2][1] === 2 && cases[2][2] === 'Полдник, ужин, игры и прогулка', cases[2][2]);
check('8–13:30: три и «полный день»', cases[3][0] === 'full' && cases[3][1] === 3, cases[3].join(' / '));
check('9–18: четыре (без завтрака)', cases[4][1] === 4, cases[4][2]);
await scrollTo('#day', 200); await page.waitForTimeout(400);
await page.focus('#t-to'); for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(200);
check('клавиатура двигает «Заберу» до 13:00 → утренняя', (await page.textContent('[data-sum]')).includes('Утренняя группа'), await page.textContent('[data-sum]'));
check('ручки не сходятся ближе часа', await page.evaluate(() => +document.querySelector('#t-to').value - +document.querySelector('#t-from').value >= 60));
await click('.age:nth-child(2) span'); await page.waitForTimeout(150);
const q15 = await page.textContent('[data-question]');
check('«Полтора» → «полтора года» и заметка', q15.includes('Ребёнку полтора года') && await page.isVisible('[data-age-note]'), q15);
await click('.age:nth-child(6) span'); await page.waitForTimeout(150);
check('«5» → «5 лет»', (await page.textContent('[data-question]')).includes('5 лет'));
await click('[data-copy]'); await page.waitForTimeout(300);
check('«Скопировать вопрос» пишет в буфер', (await page.evaluate(() => navigator.clipboard.readText().catch(() => ''))).startsWith('Здравствуйте!'));
check('тарелок на месте 5, неактивные помечены', (await page.locator('.plate').count()) === 5 && (await page.locator('.plate.is-off').count()) >= 1);
check('ссылка ВК — диалог сообщества', (await page.getAttribute('[data-vk-ask]', 'href')) === 'https://vk.me/clubvesnushkikrasnodar');

// спираль
await scrollTo('#mittens', 100); await page.waitForTimeout(800);
const n = await page.locator('.mit').count();
check('варежек ' + (w < 760 ? 7 : 11), n === (w < 760 ? 7 : 11), String(n));
if (!RM && w >= 1000) {
  const vis = await page.evaluate(() => { const els = [...document.querySelectorAll('.mit')]; return els.findIndex((e) => { const r = e.getBoundingClientRect(); return r.top > 80 && r.bottom < innerHeight - 20 && r.left > 20 && r.right < innerWidth - 20; }); });
  const m = page.locator('.mit').nth(vis);
  const b1 = await m.boundingBox(); await page.mouse.move(b1.x + b1.width / 2, b1.y + b1.height / 2); await page.waitForTimeout(150);
  const t1 = await m.evaluate((e) => e.style.transform); await page.waitForTimeout(900);
  const t2 = await m.evaluate((e) => e.style.transform);
  const tr = (s) => s.match(/translate\(([^)]+)\)/)[1];
  check('наведение останавливает варежку', tr(t1) === tr(t2), tr(t1) + ' / ' + tr(t2));
  await page.mouse.click(b1.x + b1.width / 2, b1.y + b1.height / 2); await page.waitForTimeout(300);
  check('клик по варежке — крупно на листе', await page.evaluate(() => !document.querySelector('[data-lb]').hidden && document.querySelector('[data-lb]').classList.contains('is-mitten')));
  await page.keyboard.press('Escape');
}

// якоря и связь
await page.evaluate(() => { window.__lenis ? __lenis.scrollTo(0, { immediate: true, force: true }) : scrollTo(0, 0); }); await page.waitForTimeout(300);
if (w >= 1000) { await click('.nav a[href="#visit"]'); await page.waitForTimeout(1800); check('якорь «Как найти» доводит до финала', await page.evaluate(() => Math.abs(document.getElementById('visit').getBoundingClientRect().top) < 40)); }
check('телефон tel:+79892821184', await page.evaluate(() => [...document.querySelectorAll('a[href^="tel:"]')].every((a) => a.getAttribute('href') === 'tel:+79892821184')));
check('маршрут ведёт на Яндекс Карты с координатами', await page.evaluate(() => /rtext=~45\.065994/.test(document.querySelector('a[href*="rtext"]').href)));
check('кнопки в одну строку', await page.evaluate(() => [...document.querySelectorAll('.btn')].filter((b) => b.offsetParent).every((b) => b.getBoundingClientRect().height < 60)));
check('у всех img есть alt', await page.evaluate(() => [...document.querySelectorAll('img')].every((i) => i.hasAttribute('alt'))));
check('нет ошибок в консоли', errs.length === 0, errs.slice(0, 4).join(' | '));
console.log(`\n${ok}/${ok + bad}`);
await ctx.close();
