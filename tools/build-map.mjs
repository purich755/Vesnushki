// Статичная карта из тайлов OpenStreetMap, перекрашенная в палитру сайта (не виджет Яндекса).
//   node tools/build-map.mjs  -> assets/img/map/*.webp + границы в raw/osm/map.json
import sharp from 'sharp'; import fs from 'node:fs';
const MAPS = {
  near: { z: 17, lon0: 39.0058, lon1: 39.0188, lat0: 45.0612, lat1: 45.0690 },
};
const POINTS = { sad: [45.065994, 39.011108], stop: [45.062962, 39.0146009] };
const tx = (lon, z) => ((lon + 180) / 360) * 2 ** z * 256;
const ty = (lat, z) => ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z * 256;
// палитра сайта: обои раздевалки, лаймовый стол, шторы, бумага, тёмная веснушка
const P = { tile: [244, 226, 160], green: [214, 216, 122], water: [201, 224, 220], road: [255, 253, 246], bld: [236, 205, 140], ink: [67, 32, 15], main: [255, 236, 190] };
fs.mkdirSync('raw/osm', { recursive: true });
const meta = {};
for (const [name, m] of Object.entries(MAPS)) {
  const X0 = tx(m.lon0, m.z), X1 = tx(m.lon1, m.z), Y0 = ty(m.lat1, m.z), Y1 = ty(m.lat0, m.z);
  const W = Math.round(X1 - X0), H = Math.round(Y1 - Y0);
  const comps = [];
  for (let x = Math.floor(X0 / 256); x <= Math.floor(X1 / 256); x++) for (let y = Math.floor(Y0 / 256); y <= Math.floor(Y1 / 256); y++) {
    const f = `raw/osm/${m.z}-${x}-${y}.png`;
    if (!fs.existsSync(f)) {
      const r = await fetch(`https://tile.openstreetmap.org/${m.z}/${x}/${y}.png`, { headers: { 'User-Agent': 'static-demo-map-build/1.0 (one-off)' } });
      if (!r.ok) throw new Error(`tile ${x},${y}: ${r.status}`);
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); await new Promise((r) => setTimeout(r, 120));
    }
    comps.push({ input: f, left: Math.round(x * 256 - X0), top: Math.round(y * 256 - Y0) });
  }
  const { data, info } = await sharp({ create: { width: W, height: H, channels: 3, background: '#fff' } })
    .composite(comps.map((c) => ({ ...c, left: c.left, top: c.top }))).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (r + g + b) / 3;
    let c;
    if (b > r + 25 && b > g - 5 && l > 120) c = P.water;                       // вода
    else if (g > r + 12 && g > b + 4) c = P.green;                              // лес, парки, газоны
    else if (r > 240 && g > 240 && b > 240) c = P.road;                         // улицы
    else if (r > 235 && g > 200 && b < 200 && r - b > 40) c = P.main;           // крупные улицы (жёлтые/оранжевые)
    else if (l > 222 && mx - mn < 14) c = P.tile;                               // фон
    else if (l > 190 && mx - mn < 22) c = P.bld;                                // дома
    else { const t = Math.min(1, Math.max(0, (225 - l) / 150)); c = P.tile.map((v, k) => Math.round(v + (P.ink[k] - v) * t)); } // подписи и границы
    out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2];
  }
  const img = sharp(out, { raw: { width: W, height: H, channels: 3 } });
  await img.clone().webp({ quality: 82 }).toFile(`assets/img/map-${name}.webp`);
  const pts = {}; for (const [k, [la, lo]] of Object.entries(POINTS)) pts[k] = [+((tx(lo, m.z) - X0) / W * 100).toFixed(2), +((ty(la, m.z) - Y0) / H * 100).toFixed(2)];
  meta[name] = { ...m, w: W, h: H, pts };
  console.log(name, W, H);
}
fs.writeFileSync('raw/osm/map.json', JSON.stringify(meta, null, 1));
