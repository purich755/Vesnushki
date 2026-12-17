/* Солнце из пластилиновых шариков (assets/sun.json, разобрано заранее в tools/sun.py).
   Покой: шарики у курсора отходят на 8–14 px и пружинят назад. Скролл 0–90vh: солнце разлетается лучами
   от лица наружу, за быстрыми шариками короткие мазки; восемь шариков летят в альбом и становятся веснушками.
   Прокрутка назад собирает солнце. До load, без JS и при reduce стоит картинка из тех же шариков. */
(function () {
  const VS = window.VS;
  const hero = document.querySelector('.hero');
  const sunBox = document.querySelector('[data-sun]');
  const cv = document.querySelector('[data-fx]');
  const album = document.getElementById('album');
  if (!hero || !sunBox || !cv || VS.rm) return;

  const start = () => fetch('assets/sun.json').then((r) => r.json()).then(init).catch(() => {});
  if (document.readyState === 'complete') setTimeout(start, 60); else addEventListener('load', () => setTimeout(start, 60));

  function init(data) {
    const g = cv.getContext('2d');
    const mob = VS.mobile();
    const set = mob ? data.m : data.d;
    const pal = data.pal;
    const spr = pal.map((c) => [0, 1, 2, 3].map((v) => VS.ball(c, v, 'fx', mob ? 48 : 64)));
    const frSpr = VS.ball('#B5561F', 1, 'fx', 64);
    const K = 64 / 51; // в спрайте шарик радиусом 25.5 из 64 (остальное — тень)
    const FX = data.face[0], FY = data.face[1], FR = data.faceR;
    const rnd = VS.rand(2026);
    const n = set.length;
    const X = new Float32Array(n), Y = new Float32Array(n), Rr = new Float32Array(n), C = new Uint8Array(n), V = new Uint8Array(n);
    const DX = new Float32Array(n), DY = new Float32Array(n), SP = new Float32Array(n), H = new Float32Array(n);
    const OX = new Float32Array(n), OY = new Float32Array(n), VX = new Float32Array(n), VY = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [x, y, r, ci] = set[i];
      X[i] = x / 1000; Y[i] = y / 1000; Rr[i] = r / 1000; C[i] = ci; V[i] = (rnd() * 4) | 0; H[i] = rnd();
      const dx = x - FX, dy = y - FY, d = Math.hypot(dx, dy) || 1;
      let a = Math.atan2(dy, dx) + (rnd() - .5) * (d < FR ? 1.4 : .32);
      DX[i] = Math.cos(a); DY[i] = Math.sin(a);
      SP[i] = (d < FR ? .28 + .5 * (d / FR) : 1 + 1.25 * Math.min(1, (d - FR) / (480 - FR))) * (.8 + rnd() * .4);
    }
    // восемь шариков на кончиках лучей — им лететь в альбом
    const special = [];
    const targets = (VS.albumFreckles || []).slice(0, 8);
    for (let k = 0; k < targets.length; k++) {
      const want = -Math.PI * .85 + k * (Math.PI * 2 / targets.length);
      let best = -1, bs = -1e9;
      for (let i = 0; i < n; i++) {
        if (special.includes(i) || C[i] > 3) continue;
        const dx = set[i][0] - FX, dy = set[i][1] - FY, d = Math.hypot(dx, dy);
        if (d < FR + 50) continue;
        let da = Math.abs(Math.atan2(dy, dx) - want); da = Math.min(da, Math.PI * 2 - da);
        const sc = d * .004 - da * 3;
        if (sc > bs) { bs = sc; best = i; }
      }
      if (best >= 0) special.push(best);
    }
    const isSp = new Int8Array(n).fill(-1);
    special.forEach((i, k) => (isSp[i] = k));

    let W = 0, Hh = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      W = innerWidth; Hh = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineCap = 'round';
      kick();
    };

    let px = -9999, py = -9999, pAt = 0;
    const setP = (e) => { px = e.clientX; py = e.clientY; pAt = performance.now(); kick(); };
    hero.addEventListener('pointermove', setP, { passive: true });
    hero.addEventListener('pointerdown', setP, { passive: true });
    hero.addEventListener('pointerleave', () => { px = py = -9999; kick(); });

    const smooth = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
    let landed = null, raf = 0, idleFrames = 0, drawn = false;
    const setLanded = (v) => {
      if (v === landed || !album) return;
      landed = v;
      album.classList.toggle('is-waiting', !v);
      if (v && VS.albumLand) VS.albumLand();
    };

    function frame(now) {
      raf = 0;
      const vh = Hh;
      const p = Math.max(0, scrollY / (vh * .9));
      const rect = sunBox.getBoundingClientRect();
      const S = rect.width, L = rect.left, T = rect.top;
      g.clearRect(0, 0, W, Hh);
      if (p > 1.3) { setLanded(true); drawn = false; return; } // всё улетело — стоим, пока не вернутся
      const e = p > 0 ? Math.pow(Math.min(p, 1.3), 1.45) : 0;
      const ePrev = p > .04 ? Math.pow(Math.min(p, 1.3) - .045, 1.45) : 0;
      const maxD = 1.15 * Math.hypot(W, vh);
      const fade = 1 - smooth(.5, 1, p);
      const pointerOn = px > -999 && now - pAt < 4000 && p < .35;
      const R0 = S * .12;
      let moving = p > 0 && p < 1.3;
      const tr = targets.map((t) => { const b = t.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width * .64]; });

      // мазки за быстрыми шариками — линия того же цвета с круглыми концами
      if (p > .015 && fade > .02) {
        g.globalAlpha = .42 * fade;
        for (let i = 0; i < n; i += 2) {
          if (SP[i] < .9 || isSp[i] >= 0) continue;
          const hx = L + X[i] * S + OX[i], hy = T + Y[i] * S + OY[i];
          const k = SP[i] * maxD;
          g.strokeStyle = pal[C[i]];
          g.lineWidth = Rr[i] * S * 1.25 * (1 + .5 * e);
          g.beginPath(); g.moveTo(hx + DX[i] * k * ePrev, hy + DY[i] * k * ePrev); g.lineTo(hx + DX[i] * k * e, hy + DY[i] * k * e); g.stroke();
        }
      }
      for (let i = 0; i < n; i++) {
        const hx = L + X[i] * S, hy = T + Y[i] * S;
        // пружина от курсора
        let tx = 0, ty = 0;
        if (pointerOn) {
          const dx = hx - px, dy = hy - py, d = Math.hypot(dx, dy);
          if (d < R0 && d > .1) { const push = (1 - d / R0) * (8 + 6 * H[i]); tx = (dx / d) * push; ty = (dy / d) * push; }
        }
        VX[i] = (VX[i] + (tx - OX[i]) * .16) * .78; VY[i] = (VY[i] + (ty - OY[i]) * .16) * .78;
        OX[i] += VX[i]; OY[i] += VY[i];
        if (Math.abs(VX[i]) + Math.abs(VY[i]) > .02 || Math.abs(OX[i]) + Math.abs(OY[i]) > .05) moving = true;
        const rp = Rr[i] * S;
        const sp = isSp[i];
        if (sp >= 0 && tr[sp]) {
          if (p >= 1) continue;
          const t = smooth(.06, 1, p);
          const sx = hx + OX[i], sy = hy + OY[i];
          const [ex, ey, er] = tr[sp];
          const cx = sx + DX[i] * maxD * .22, cy = sy + DY[i] * maxD * .22 - vh * .15;
          const u = 1 - t;
          const x = u * u * sx + 2 * u * t * cx + t * t * ex, y = u * u * sy + 2 * u * t * cy + t * t * ey;
          const D = (rp + (er - rp) * t) * 2 * K;
          const mixA = smooth(.35, .85, t);
          if (mixA < 1) { g.globalAlpha = 1 - mixA; g.drawImage(spr[C[i]][V[i]], x - D / 2, y - D / 2, D, D); }
          if (mixA > 0) { g.globalAlpha = mixA; g.drawImage(frSpr, x - D / 2, y - D / 2, D, D); }
          continue;
        }
        if (fade <= .01) continue;
        const k = SP[i] * maxD * e;
        const x = hx + OX[i] + DX[i] * k, y = hy + OY[i] + DY[i] * k;
        const D = rp * 2 * K * (1 + .5 * e);
        if (x < -D || y < -D || x > W + D || y > vh + D) continue;
        g.globalAlpha = fade;
        g.drawImage(spr[C[i]][V[i]], x - D / 2, y - D / 2, D, D);
      }
      g.globalAlpha = 1;
      setLanded(p >= 1);
      if (!drawn) { drawn = true; hero.classList.add('is-live'); }
      // в покое без курсора замираем; скролл/курсор будят
      idleFrames = moving || pointerOn ? 0 : idleFrames + 1;
      if (idleFrames < 3 && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function kick() { idleFrames = 0; if (!raf) raf = requestAnimationFrame(frame); }
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', kick);
    VS.sunKick = kick;
    resize();
  }
})();
