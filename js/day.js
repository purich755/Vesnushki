/* «Когда привести и когда забрать?»: две ручки шкалы, итог считается из распорядка в data.js. */
(function () {
  const VS = window.VS, D = window.VS_DATA;
  const sec = document.getElementById('day');
  if (!sec || !D) return;
  const $ = (s) => sec.querySelector(s);
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fmt = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const SCHED = D.schedule.map((a) => ({ ...a, a: toMin(a.s), b: toMin(a.e) }));
  const MEAL_ORDER = ['breakfast', 'second', 'lunch', 'snack', 'dinner'];
  const RING = { breakfast: '#EF8E22', second: '#B8174F', lunch: '#B5561F', snack: '#FFC93C', dinner: '#1F5640' };

  /* возраст */
  const ages = $('[data-ages]');
  D.ages.forEach((a) => {
    const l = document.createElement('label');
    l.className = 'age';
    l.innerHTML = `<input type="radio" name="age" value="${a.v}"${a.v === '3' ? ' checked' : ''}><span>${a.label}</span>`;
    ages.appendChild(l);
  });

  /* тарелки */
  const plates = $('[data-plates]');
  MEAL_ORDER.forEach((k) => {
    const m = D.meals[k];
    const li = document.createElement('li');
    li.className = 'plate'; li.dataset.meal = k; li.style.setProperty('--ring', RING[k]);
    li.innerHTML = `<span class="plate__img">${m.img ? `<img src="assets/img/${m.img}-210.webp" srcset="assets/img/${m.img}-210.webp 210w, assets/img/${m.img}-420.webp 420w" sizes="(max-width: 760px) 150px, 180px" width="210" height="210" loading="lazy" alt="${m.name}: ${m.menu.toLowerCase()}">` : `<canvas width="420" height="420" role="img" aria-label="Яблоко из пластилиновых шариков"></canvas>`}</span><p class="plate__n">${m.name}</p><p class="plate__m">${m.menu}</p>`;
    plates.appendChild(li);
  });
  // второй завтрак: фото нет — яблоко слеплено из тех же шариков
  const cv = plates.querySelector('canvas');
  if (cv) {
    const g = cv.getContext('2d');
    g.fillStyle = '#FFF6E0'; g.fillRect(0, 0, 420, 420);
    const inApple = (x, y) => {
      const l = Math.hypot(x - 158, y - 240) < 132, r = Math.hypot(x - 262, y - 240) < 132;
      const notch = Math.hypot(x - 210, y - 92) < 52;
      return (l || r) && !notch && y > 104 && y < 382 && !(y > 352 && Math.abs(x - 210) < 26);
    };
    const rnd = VS.rand(5), sp = 29;
    for (let row = 0; row * sp * .87 < 420; row++) {
      for (let col = 0; col * sp < 440; col++) {
        const x = col * sp + (row % 2 ? sp / 2 : 0), y = row * sp * .87 + 10;
        if (!inApple(x, y)) continue;
        const lit = (x - 150) * (x - 150) + (y - 170) * (y - 170) < 2600;
        const c = lit ? '#E5806C' : rnd() < .2 ? '#B8283A' : '#D9473F';
        const s = sp * (1.12 + rnd() * .12);
        g.drawImage(VS.ball(c, Math.floor(rnd() * 4), 'fx'), x - s / 2, y - s / 2, s, s);
      }
    }
    [[206, 90], [210, 66], [214, 44]].forEach(([x, y]) => g.drawImage(VS.ball('#6B3D26', 1, 'fx'), x - 16, y - 16, 32, 32));
    [[244, 70], [270, 60], [296, 56], [256, 88], [284, 80]].forEach(([x, y], i) => g.drawImage(VS.ball(i % 2 ? '#6E9A2E' : '#8DBF5A', i, 'fx'), x - 16, y - 16, 32, 32));
  }

  /* распорядок списком */
  const sched = $('[data-sched]');
  SCHED.forEach((a) => {
    const li = document.createElement('li');
    li.innerHTML = `<time>${a.s}–${a.e}</time><span>${a.t}</span>`;
    sched.appendChild(li);
    a.li = li;
  });

  const from = $('#t-from'), to = $('#t-to');
  const MIN = +from.min, MAX = +from.max, GAP = 60;
  const sum = $('[data-sum]'), count = $('[data-count]'), q = $('[data-question]'), note = $('[data-age-note]');
  const tagF = $('[data-tag-from]'), tagT = $('[data-tag-to]'), fill = $('[data-fill]');
  const arcSun = $('[data-arc-sun]'), arcLit = $('[data-arc-lit]'), arcPath = sec.querySelector('.arc__path');
  arcLit.setAttribute('pathLength', '1000');
  let last = 'to';

  const NUM = { 1: 'Один раз поест', 2: 'Два раза поест', 3: 'Три раза поест', 4: 'Четыре раза поест', 5: 'Пять раз поест' };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function compute(a, b) {
    const inside = SCHED.filter((x) => x.a >= a && x.b <= b);
    const meals = inside.filter((x) => x.type === 'meal');
    const walks = inside.filter((x) => x.type === 'walk').length;
    const sleep = inside.some((x) => x.type === 'sleep');
    const cls = inside.some((x) => x.type === 'class');
    const group = b <= 13 * 60 ? 'morning' : a >= 15 * 60 ? 'evening' : 'full';
    const parts = [];
    if (group === 'evening') {
      if (meals.length) parts.push(cap(meals.map((m) => D.meals[m.meal].short).join(', ')));
      parts.push(walks ? 'игры и прогулка' : 'игры');
      return { group, inside, meals, text: parts.join(', ') };
    }
    parts.push(meals.length ? NUM[meals.length] : 'Поесть не успеет');
    if (walks === 2) parts.push('дважды погуляет'); else if (walks === 1) parts.push('погуляет');
    if (sleep) parts.push('поспит два часа');
    else if (cls) parts.push('позанимается');
    return { group, inside, meals, text: parts.join(', ') };
  }

  const pos = (v) => (v - MIN) / (MAX - MIN);
  function placeSun() {
    const v = last === 'from' ? +from.value : +to.value;
    const len = arcPath.getTotalLength();
    // по горизонтали шкале соответствует x, ищем точку дуги с нужным x
    const tx = 20 + pos(v) * 960;
    let lo = 0, hi = len;
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (arcPath.getPointAtLength(mid).x < tx) lo = mid; else hi = mid; }
    const p = arcPath.getPointAtLength(lo);
    const box = arcSun.parentElement.getBoundingClientRect();
    arcSun.style.transform = `translate(${(p.x / 1000) * box.width}px, ${(p.y / 300) * box.height}px)`;
  }

  function update() {
    const a = +from.value, b = +to.value;
    const r = compute(a, b);
    sum.innerHTML = `<b>${D.groups[r.group]}.</b> ${r.text}`;
    const fa = pos(a), fb = pos(b);
    const W = 'calc(23px + (100% - 46px) * ';
    fill.style.left = (fa * 100) + '%'; fill.style.right = ((1 - fb) * 100) + '%';
    tagF.style.left = `${W}${fa})`; tagT.style.left = `${W}${fb})`;
    tagF.textContent = `Привезу в ${fmt(a)}`; tagT.textContent = `Заберу в ${fmt(b)}`;
    from.setAttribute('aria-valuetext', `Привезу в ${fmt(a)}`); to.setAttribute('aria-valuetext', `Заберу в ${fmt(b)}`);
    // когда ручки сходятся у правого края, верхней должна быть левая
    from.style.zIndex = a > MAX - 120 ? 3 : 2;
    arcLit.setAttribute('stroke-dasharray', `${((fb - fa) * 1000).toFixed(1)} 1000`);
    arcLit.setAttribute('stroke-dashoffset', `${(-fa * 1000).toFixed(1)}`);
    SCHED.forEach((x) => x.li.classList.toggle('is-off', !r.inside.includes(x)));
    const got = new Set(r.meals.map((m) => m.meal));
    plates.querySelectorAll('.plate').forEach((p) => p.classList.toggle('is-off', !got.has(p.dataset.meal)));
    count.textContent = `Тарелок за день: ${got.size} из 5`;
    const age = sec.querySelector('input[name="age"]:checked').value;
    const ag = D.ages.find((x) => x.v === age);
    q.textContent = `Здравствуйте! Ребёнку ${ag.phrase}. Хотим приводить к ${fmt(a)} и забирать в ${fmt(b)}. Есть ли место и сколько это стоит?`;
    const n = D.ageNotes[age];
    note.hidden = !n; if (n) note.textContent = n;
    placeSun();
  }

  from.addEventListener('input', () => {
    last = 'from';
    if (+to.value - +from.value < GAP) {
      if (+from.value + GAP > MAX) from.value = MAX - GAP;
      to.value = +from.value + GAP;
    }
    update();
  });
  to.addEventListener('input', () => {
    last = 'to';
    if (+to.value - +from.value < GAP) {
      if (+to.value - GAP < MIN) to.value = MIN + GAP;
      from.value = +to.value - GAP;
    }
    update();
  });
  ages.addEventListener('change', update);
  addEventListener('resize', placeSun);

  /* связь */
  const toast = $('[data-toast]');
  const say = (t) => { toast.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => (toast.textContent = ''), 6000); };
  $('[data-copy]').addEventListener('click', async () => {
    const ok = await VS.copy(q.textContent);
    say(ok ? 'Вопрос скопирован' : 'Не получилось скопировать. Выделите текст на листе');
  });
  $('[data-vk-ask]').addEventListener('click', () => {
    VS.copy(q.textContent).then((ok) => say(ok ? 'Вопрос скопирован, вставьте в сообщение' : 'Вопрос на листе, его можно выделить и скопировать'));
  });

  update();
  sec.classList.add('is-ready');
  VS.dayCompute = compute; // для самопроверки
})();
