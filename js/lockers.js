/* Шкафчики: дверца на петле с отскоком, три открываются сами, фото крупно в своём лайтбоксе. */
(function () {
  const VS = window.VS;
  const grid = document.querySelector('[data-lockers]');
  if (!grid) return;
  const lockers = [...grid.querySelectorAll('.locker')];
  const setOpen = (lk, open) => {
    const door = lk.querySelector('.locker__door');
    const inside = lk.querySelector('.locker__in');
    door.setAttribute('aria-expanded', String(open));
    door.setAttribute('aria-label', `Шкафчик «${lk.querySelector('.locker__name').textContent}»${open ? ', открыт' : ''}`);
    if (open) inside.removeAttribute('inert'); else inside.setAttribute('inert', '');
  };
  lockers.forEach((lk) => {
    setOpen(lk, false);
    lk.querySelector('.locker__door').addEventListener('click', () => setOpen(lk, lk.querySelector('.locker__door').getAttribute('aria-expanded') !== 'true'));
  });
  // три дверцы открываются сами, один раз
  const auto = [0, 3, 6];
  if (VS.rm) auto.forEach((i) => setOpen(lockers[i], true));
  else VS.once(grid, () => auto.forEach((i, k) => setTimeout(() => setOpen(lockers[i], true), 250 + k * 260)), '0px 0px -35% 0px');

  // лайтбокс: все фото шкафчиков подряд
  const phs = lockers.map((lk) => lk.querySelector('.locker__ph'));
  const list = phs.map((b) => ({ src: b.dataset.full, cap: b.dataset.cap, alt: b.querySelector('img').alt }));
  phs.forEach((b, i) => b.addEventListener('click', () => VS.lightbox(list, i, b)));
})();
