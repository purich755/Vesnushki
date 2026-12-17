/* Общее: пластилиновый шарик (один спрайт на весь сайт), Lenis, края картона, лайтбокс, мелкие сцены. */
(function () {
  const VS = (window.VS = window.VS || {});
  const html = document.documentElement;
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  VS.rm = rm;
  if (rm) html.classList.add('rm');
  VS.mobile = () => window.innerWidth < 760;

  /* ---------- детерминированный случай ---------- */
  VS.rand = function (seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  /* ---------- пластилиновый шарик ----------
     Неровный край, мягкий блик сверху слева, снизу тень тоном темнее самого шарика, у части — след пальца.
     kind 'fx' — с тонированной тенью под шариком (для канваса), 'dom' — без тени, во весь квадрат. */
  const INK = [67, 32, 15];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const cache = new Map();
  VS.ball = function (color, variant = 0, kind = 'fx', size = 64) {
    const key = color + variant + kind + size;
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const base = hex(color);
    const S = size / 64;
    const cx = 32 * S, cy = (kind === 'fx' ? 29 : 32) * S, R = (kind === 'fx' ? 25.5 : 31) * S;
    const rnd = VS.rand(97 + variant * 131 + base[0]);
    if (kind === 'fx') {
      const sg = g.createRadialGradient(cx + 1.5 * S, cy + R * .42, R * .2, cx + 1.5 * S, cy + R * .42, R * 1.08);
      sg.addColorStop(0, 'rgba(118,44,18,.34)'); sg.addColorStop(1, 'rgba(118,44,18,0)');
      g.save(); g.translate(0, 0); g.scale(1, .8); g.fillStyle = sg; g.beginPath(); g.arc(cx + 1.5 * S, (cy + R * .42) / .8, R * 1.1, 0, Math.PI * 2); g.fill(); g.restore();
    }
    // неровный контур
    const N = 22, ph = rnd() * 6.28, amp = .028 + rnd() * .03;
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = R * (1 + amp * Math.sin(a * 3 + ph) + amp * .6 * Math.sin(a * 5 + ph * 1.7));
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * (.97 + rnd() * .02);
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
    g.save(); g.clip();
    g.fillStyle = rgba(base, 1); g.fillRect(0, 0, size, size);
    // тень снизу — тот же цвет темнее
    const dg = g.createRadialGradient(cx - R * .25, cy - R * .35, R * .3, cx, cy, R * 1.12);
    dg.addColorStop(0, rgba(base, 0)); dg.addColorStop(.55, rgba(base, 0)); dg.addColorStop(1, rgba(mix(base, INK, .5), 1));
    g.fillStyle = dg; g.fillRect(0, 0, size, size);
    // мягкий свет сверху слева
    const lg = g.createRadialGradient(cx - R * .38, cy - R * .42, 0, cx - R * .38, cy - R * .42, R * 1.05);
    lg.addColorStop(0, rgba(mix(base, [255, 252, 240], .58), .92)); lg.addColorStop(.55, rgba(mix(base, [255, 252, 240], .2), .25)); lg.addColorStop(1, rgba(base, 0));
    g.fillStyle = lg; g.fillRect(0, 0, size, size);
    // след пальца
    if (variant === 3) {
      g.strokeStyle = rgba(mix(base, INK, .5), .13); g.lineWidth = 1.1 * S;
      const fx = cx + R * .15, fy = cy + R * .05;
      for (let k = 1; k <= 5; k++) { g.beginPath(); g.ellipse(fx, fy, k * 3.1 * S, k * 2.4 * S, -.5, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
    }
    // крошечные зёрна пластилина
    for (let k = 0; k < 7; k++) { g.fillStyle = rgba(mix(base, INK, .3), .12); g.fillRect(cx + (rnd() - .5) * R * 1.4, cy + (rnd() - .5) * R * 1.4, 1.2 * S, 1.2 * S); }
    g.restore();
    cache.set(key, c);
    return c;
  };
  const urls = new Map();
  VS.ballURL = function (color, variant = 0) {
    const k = color + variant;
    if (!urls.has(k)) urls.set(k, VS.ball(color, variant, 'dom', 96).toDataURL('image/png'));
    return urls.get(k);
  };
  /* любой .ball с data-c получает картинку из спрайта */
  VS.paintBalls = function (root = document) {
    root.querySelectorAll('.ball[data-c]:not([data-sprite])').forEach((el, i) => {
      el.style.setProperty('--img', `url(${VS.ballURL(el.dataset.c, +el.dataset.v || i % 4)})`);
      el.setAttribute('data-sprite', '');
    });
  };
  // общие переменные для CSS: шарик-веснушка, ручки шкалы
  html.style.setProperty('--ball-freckle', `url(${VS.ballURL('#B5561F', 1)})`);
  html.style.setProperty('--thumb-from', `url(${VS.ballURL('#B8174F', 3)})`);
  html.style.setProperty('--thumb-to', `url(${VS.ballURL('#1F5640', 2)})`);

  /* ---------- края картона: свой путь на каждый стык, отклонение 3–6 px ---------- */
  const COL = { cheek: '#F8B698', sun: '#FFC93C', wall: '#F4E2A0', lime: '#CBD95A', table: '#F5A62E', air: '#C9E0DC', bloom: '#B8174F', bush: '#1F5640' };
  document.querySelectorAll('[data-edge]').forEach((sec, si) => {
    const r = VS.rand(31 + si * 977);
    let x = 0, d = 'M0 10 ';
    const pts = [];
    while (x < 1440) { pts.push([x, 3 + r() * 4.5]); x += 90 + r() * 170; }
    pts.push([1440, 3 + r() * 4.5]);
    d += pts.map(([px, py]) => `L${px.toFixed(0)} ${py.toFixed(1)}`).join(' ') + ' L1440 10 Z';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'edge'); svg.setAttribute('viewBox', '0 0 1440 10'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<path d="${d}" fill="${COL[sec.dataset.edge]}"/>`;
    sec.prepend(svg);
  });

  /* ---------- веснушки по фону первого экрана ---------- */
  const fr = document.querySelector('[data-freckles]');
  if (fr) {
    const r = VS.rand(12);
    // только свободные места: над заголовком, у левого края, между текстом и солнцем, у нижнего края
    const spots = VS.mobile()
      ? [[46, 12, 9], [8, 47, 7], [40, 40, 6], [88, 54, 8], [62, 6, 6], [94, 96, 9], [30, 50, 5]]
      : [[6, 15, 12], [31, 11, 8], [44, 94, 13], [2.5, 58, 10], [24, 95, 7], [52, 10, 9], [47, 52, 7], [9, 94, 11], [48, 39, 6], [53, 64, 8], [3, 33, 6], [16, 9, 7], [35, 95, 9]];
    const cols = ['#B5561F', '#B5561F', '#B5561F', '#EF8E22', '#B5561F', '#F7B12E', '#B5561F', '#96103F', '#B5561F', '#2F6DB5', '#B5561F', '#EF8E22', '#B5561F', '#1F5640'];
    spots.forEach(([x, y, s], i) => {
      const b = document.createElement('span');
      b.className = 'ball'; b.dataset.c = cols[i]; b.dataset.v = String(i % 4);
      b.style.cssText = `left:${x}%;top:${y}%;width:${s + r() * 3}px;height:${s + r() * 3}px`;
      fr.appendChild(b);
    });
  }
  VS.paintBalls();

  /* ---------- висячие кавычки: открывающая выносится за край ровно на свою ширину ---------- */
  VS.hang = function (root = document) {
    root.querySelectorAll('.q p').forEach((p) => {
      if (p.querySelector('.hq')) return;
      const t = p.firstChild;
      if (!t || t.nodeType !== 3 || t.data[0] !== '«') return;
      const sp = document.createElement('span'); sp.className = 'hq'; sp.textContent = '«';
      t.data = t.data.slice(1); p.insertBefore(sp, t);
      sp.style.marginLeft = -sp.getBoundingClientRect().width + 'px';
    });
  };
  VS.hang();
  if (document.fonts) document.fonts.ready.then(() => document.querySelectorAll('.hq').forEach((h) => { h.style.marginLeft = '0px'; h.style.marginLeft = -h.getBoundingClientRect().width + 'px'; }));

  /* ---------- Lenis + ScrollTrigger ---------- */
  const hasG = !!window.gsap;
  if (hasG && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  if (!rm && window.Lenis) {
    const lenis = new Lenis({ lerp: .11, wheelMultiplier: 1, smoothWheel: true });
    VS.lenis = window.__lenis = lenis;
    if (hasG && window.ScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  VS.scrollTo = (target) => {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    if (VS.lenis) VS.lenis.scrollTo(el, { offset: -8, duration: 1.2 });
    else el.scrollIntoView({ behavior: rm ? 'auto' : 'smooth' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    VS.scrollTo(el);
    history.replaceState(null, '', id);
    if (id !== '#top') setTimeout(() => { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }, VS.lenis ? 1250 : 50);
  });

  /* ---------- шапка: прячется при прокрутке вниз, активный пункт ---------- */
  const hdr = document.querySelector('[data-hdr]');
  let lastY = scrollY;
  const navLinks = [...document.querySelectorAll('.nav a')];
  const onScroll = () => {
    const y = scrollY;
    if (hdr) hdr.classList.toggle('is-hidden', y > lastY && y > innerHeight * .6 && !hdr.contains(document.activeElement));
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      navLinks.forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === '#' + en.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    ['album', 'day', 'questions', 'visit', 'lockers', 'kitchen', 'mittens', 'teacher', 'holiday', 'top'].forEach((id) => { const s = document.getElementById(id); s && io.observe(s); });
  }

  /* ---------- одноразовые появления ---------- */
  VS.once = function (el, fn, margin = '0px 0px -25% 0px') {
    if (!el) return;
    if (!('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver((ents) => { if (ents.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin });
    io.observe(el);
  };
  // кухня: фото открываются снизу вверх по очереди, один раз
  const kit = document.querySelector('.kitchen');
  VS.once(kit, () => kit.classList.add('is-in'), '0px 0px -30% 0px');
  // вопросы: у дочитанного вопроса появляется веснушка
  if ('IntersectionObserver' in window) {
    const rio = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-read'); rio.unobserve(en.target); } }), { rootMargin: '0px 0px -45% 0px' });
    document.querySelectorAll('[data-read]').forEach((el) => rio.observe(el));
  }

  /* ---------- копирование ---------- */
  VS.copy = async function (text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      try {
        const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px';
        document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
      } catch (e2) { return false; }
    }
  };

  /* ---------- лайтбокс: Esc, стрелки, свайп, возврат фокуса ---------- */
  const lb = document.querySelector('[data-lb]');
  const lbImg = lb && lb.querySelector('[data-lb-img]');
  const lbCap = lb && lb.querySelector('[data-lb-cap]');
  let items = [], idx = 0, opener = null;
  const show = () => {
    const it = items[idx];
    lbImg.src = it.src; lbImg.alt = it.alt || ''; lbCap.textContent = it.cap || '';
    lb.classList.toggle('is-mitten', !!it.mitten);
    const multi = items.length > 1;
    lb.querySelector('[data-lb-prev]').hidden = !multi; lb.querySelector('[data-lb-next]').hidden = !multi;
  };
  VS.lightbox = function (list, i, from) {
    if (!lb) return;
    items = list; idx = i; opener = from || document.activeElement;
    show(); lb.hidden = false;
    VS.lenis && VS.lenis.stop();
    lb.querySelector('[data-lb-close]').focus();
    VS.lbOpen = true;
  };
  const close = () => { lb.hidden = true; VS.lbOpen = false; VS.lenis && VS.lenis.start(); opener && opener.focus({ preventScroll: true }); };
  const step = (d) => { idx = (idx + d + items.length) % items.length; show(); };
  if (lb) {
    lb.querySelector('[data-lb-close]').addEventListener('click', close);
    lb.querySelector('[data-lb-prev]').addEventListener('click', () => step(-1));
    lb.querySelector('[data-lb-next]').addEventListener('click', () => step(1));
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
    document.addEventListener('keydown', (e) => {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Tab') { // фокус не уходит из окна
        const f = [...lb.querySelectorAll('button:not([hidden])')];
        const i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    let sx = null, sy = 0;
    lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', (e) => {
      if (sx == null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
      sx = null;
    }, { passive: true });
  }

  if (!hasG || rm) return;

  /* ---------- воспитатель: фото чуть сдвигается в рамке, имя стоит ---------- */
  const par = document.querySelector('[data-par]');
  if (par && window.ScrollTrigger) {
    gsap.fromTo(par, { yPercent: -8 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: par.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  }

  /* ---------- ласточки на нитках: качаются от скорости скролла и успокаиваются ---------- */
  const gar = document.querySelector('[data-garland]');
  if (gar) {
    const mob = VS.mobile();
    const set = mob
      ? [['swallow-big.webp', 50, 30, 150, 1, 200], ['leaf-a.webp', 14, 50, 70, 1, 64], ['swallow-small.webp', 84, 40, 80, -1, 74]]
      : [['leaf-b.webp', 7, 70, 40, 1, 46], ['swallow-small.webp', 18, 40, 110, 1, 96], ['leaf-a.webp', 33, 90, 70, 1, 70], ['swallow-big.webp', 52, 20, 220, -1, 250], ['leaf-a.webp', 73, 60, 80, -1, 66], ['swallow-small.webp', 88, 70, 90, -1, 84]];
    const hangs = set.map(([src, left, len, w, flip]) => {
      const h = document.createElement('div');
      h.className = 'hang'; h.style.left = left + '%'; h.style.setProperty('--len', len + 'px'); h.style.setProperty('--flip', flip);
      h.innerHTML = `<img src="assets/img/${src}" width="${w}" alt="" loading="lazy">`;
      h.querySelector('img').style.width = w + 'px';
      gar.appendChild(h);
      return { el: h, a: 0, v: 0, k: .9 + Math.random() * .3 };
    });
    let vel = 0, prev = scrollY, running = false, visible = false;
    const tick = () => {
      const y = scrollY; vel = vel * .8 + (y - prev) * .2; prev = y;
      let moving = Math.abs(vel) > .05;
      hangs.forEach((h) => {
        const target = Math.max(-9, Math.min(9, -vel * .45 * h.k));
        h.v += (target - h.a) * .06; h.v *= .9; h.a += h.v;
        if (Math.abs(h.v) > .01 || Math.abs(h.a) > .05) moving = true;
        h.el.style.transform = `rotate(${h.a.toFixed(2)}deg)`;
      });
      if (moving || visible) requestAnimationFrame(tick); else running = false;
    };
    const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && !running) { running = true; prev = scrollY; requestAnimationFrame(tick); } });
    io.observe(gar);
  }

  /* ---------- финал: шарики возвращаются и складываются в маленькое солнце у телефона ---------- */
  const mini = document.querySelector('[data-mini-sun]');
  if (mini && getComputedStyle(mini).display !== 'none') {
    const pts = [[32, 32, 26, '#FFC93C']];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 - Math.PI / 2; pts.push([32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26, 10, i % 2 ? '#F7B12E' : '#FFE07A']); }
    const balls = pts.map(([x, y, s, c], i) => {
      const b = document.createElement('span');
      b.className = 'ball'; b.dataset.c = c; b.dataset.v = String(i % 4);
      b.style.cssText = `width:${s}px;height:${s}px;left:${x - s / 2}px;top:${y - s / 2}px;opacity:0`;
      mini.appendChild(b); return b;
    });
    VS.paintBalls(mini);
    VS.once(mini, () => {
      gsap.fromTo(balls, { x: () => (Math.random() - .3) * 420, y: () => -160 - Math.random() * 260, opacity: 0, scale: .6 },
        { x: 0, y: 0, opacity: 1, scale: 1, duration: 1.3, ease: 'power3.out', stagger: { each: .06, from: 'random' } });
    }, '0px 0px -20% 0px');
  }
})();
