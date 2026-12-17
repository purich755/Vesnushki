/* Варежки по спирали Архимеда вокруг заголовка: 1,6 витка, оборот ~70 с, скролл подгоняет, наведение останавливает. */
(function () {
  const VS = window.VS;
  const box = document.querySelector('[data-spiral]');
  if (!box) return;
  const ALL = [
    ['01', 'бирюзовая, раскрашена кистью'], ['02', 'жёлто-красная, пальчиковые мазки'], ['03', 'с ёлкой и синим краем из шариков'],
    ['04', 'радужная'], ['05', 'с синим узором и фиолетовыми шариками'], ['06', 'вся в голубых шариках, посередине снежинка'],
    ['07', 'с пластилиновыми цветами'], ['08', 'со звездой и полосками'], ['09', 'разноцветная акварель'],
    ['10', 'красно-фиолетовая'], ['11', 'с красным цветком и синими точками'],
  ];
  const mob = VS.mobile();
  const list = mob ? ALL.filter((_, i) => [0, 2, 3, 5, 6, 9, 10].includes(i)) : ALL;
  const items = list.map(([n, alt], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mit';
    b.setAttribute('aria-label', `Варежка ${alt}: открыть крупно`);
    b.innerHTML = `<img src="assets/img/mitten-${n}.webp" alt="" loading="lazy" decoding="async">`;
    box.appendChild(b);
    return { el: b, img: b.querySelector('img'), n, alt, k: i, th: 0, hold: false, tilt: (VS.rand(40 + i)() - .5) * 26, rot: 0 };
  });
  const lbList = items.map((it) => ({ src: `assets/img/mitten-${it.n}.webp`, alt: `Варежка ${it.alt}`, cap: `Варежка ${it.alt}`, mitten: true }));
  items.forEach((it, i) => {
    it.el.addEventListener('click', () => VS.lightbox(lbList, i, it.el));
    const on = () => (it.hold = true), off = () => (it.hold = false);
    it.el.addEventListener('pointerenter', on); it.el.addEventListener('pointerleave', off);
    it.el.addEventListener('focus', on); it.el.addEventListener('blur', off);
    it.el.addEventListener('touchstart', on, { passive: true });
    it.el.addEventListener('touchend', () => setTimeout(off, 1400), { passive: true });
  });
  if (VS.rm) return; // при reduce спираль стоит ровным рядом (CSS .rm)

  const center = box.querySelector('.spiral__center');
  const N = items.length, TURNS = 1.6, TMAX = TURNS * Math.PI * 2;
  let W, H, rx0, ry0, rx1, ry1;
  const measure = () => {
    W = box.clientWidth; H = box.clientHeight;
    const cw = center.offsetWidth, ch = center.offsetHeight;
    const iw = mob ? 112 : 170;
    rx0 = cw / 2 + iw * .42; ry0 = ch / 2 + iw * .38;
    rx1 = W / 2 - iw * (mob ? .62 : .45); ry1 = H / 2 - iw * .5;
    if (rx1 < rx0 + 40) rx1 = rx0 + 40;
    if (ry1 < ry0 + 40) ry1 = ry0 + 40;
  };
  measure();
  addEventListener('resize', measure);
  // стартовые углы равномерно по длине спирали
  items.forEach((it, i) => { it.u = (i + .5) / N; it.th = it.u * TMAX; });

  let phase = 0, vel = 0, prevY = scrollY, last = performance.now(), visible = false, raf = 0;
  const OMEGA = (Math.PI * 2) / 70; // рад/с
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const y = scrollY; vel = vel * .86 + (y - prevY) * .14; prevY = y;
    const d = OMEGA * dt + Math.min(.06, Math.abs(vel) * .0016);
    phase += d;
    items.forEach((it) => {
      if (!it.hold) it.th += d;
      const u = it.u;
      const a = it.th;
      const rx = rx0 + (rx1 - rx0) * u, ry = ry0 + (ry1 - ry0) * u;
      const x = Math.cos(a) * rx, yy = Math.sin(a) * ry;
      // ближние (внизу и снаружи) крупнее: край до 1, центр 0,45
      const depth = .5 + .5 * Math.sin(a);
      const s = (.52 + .48 * u) * (.88 + .12 * depth);
      const target = it.hold ? 0 : it.tilt + Math.cos(a) * 8;
      it.rot += (target - it.rot) * .12;
      it.el.style.transform = `translate(${x.toFixed(1)}px, ${yy.toFixed(1)}px) scale(${(it.hold ? Math.max(s, .8) : s).toFixed(3)}) rotate(${it.rot.toFixed(1)}deg)`;
      it.el.style.zIndex = it.hold ? 5 : Math.round(s * 4);
    });
    raf = visible ? requestAnimationFrame(frame) : 0;
  }
  const io = new IntersectionObserver((e) => {
    visible = e[0].isIntersecting;
    if (visible && !raf) { last = performance.now(); prevY = scrollY; raf = requestAnimationFrame(frame); }
  }, { rootMargin: '120px 0px' });
  io.observe(box);
  frame(performance.now()); // первая расстановка, даже если секция ещё ниже
})();
