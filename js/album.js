/* Альбом «Веснушка»: девять кнопок-веснушек на щеках и носу, подпись меняется рядом. */
(function () {
  const VS = window.VS, D = window.VS_DATA;
  const box = document.querySelector('[data-album]');
  const cap = document.querySelector('[data-album-cap]');
  if (!box || !cap || !D) return;
  // точки в % от лица (viewBox 400x440): левая щека, нос, правая щека; последняя — пустой кружок
  const POS = [[30, 54.5], [36.5, 59], [27.5, 61.5], [35, 51], [47, 50], [61.5, 52], [69, 56], [63.5, 60.5], [71, 63.5]];
  const COLS = ['#B5561F', '#B5561F', '#9E4A1A', '#B5561F', '#B5561F', '#9E4A1A', '#B5561F', '#B5561F', '#B5561F'];
  const btns = D.skills.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'frk' + (s.empty ? ' frk--empty' : '');
    b.style.left = POS[i][0] + '%'; b.style.top = POS[i][1] + '%';
    b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    b.setAttribute('aria-label', s.t);
    b.innerHTML = `<span class="ball" ${s.empty ? '' : `data-c="${COLS[i]}" data-v="${i % 4}"`}></span>`;
    box.appendChild(b);
    return b;
  });
  VS.paintBalls(box);
  VS.albumFreckles = btns;

  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function select(i, focus) {
    btns.forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
    const s = D.skills[i];
    let h = `<p class="album__skill">${esc(s.t)}</p>`;
    if (s.q) h += `<blockquote class="q"><p>«${esc(s.q)}»</p><footer>${esc(s.who)}</footer></blockquote>`;
    if (s.empty) h += `<a class="btn btn--bloom" href="tel:${D.tel}">Позвонить</a>`;
    cap.innerHTML = h;
    VS.hang && VS.hang(cap);
    if (focus) btns[i].focus();
    // вдавилась
    if (window.gsap && !VS.rm) gsap.fromTo(btns[i].querySelector('.ball'), { scaleX: 1.3, scaleY: .62 }, { scaleX: 1, scaleY: 1, duration: .6, ease: 'elastic.out(1, .45)', clearProps: 'transform' });
  }
  btns.forEach((b, i) => {
    b.addEventListener('click', () => select(i));
    b.addEventListener('keydown', (e) => {
      const k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); select((i + 1) % btns.length, true); }
      else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); select((i - 1 + btns.length) % btns.length, true); }
      else if (k === 'Home') { e.preventDefault(); select(0, true); }
      else if (k === 'End') { e.preventDefault(); select(btns.length - 1, true); }
    });
  });

  /* приземление шариков из солнца: приплюснулись и выпрямились */
  VS.albumLand = function () {
    if (!window.gsap || VS.rm) return;
    gsap.fromTo(btns.map((b) => b.querySelector('.ball')), { scaleX: 1.45, scaleY: .55 }, { scaleX: 1, scaleY: 1, duration: .7, ease: 'elastic.out(1, .4)', stagger: .04, clearProps: 'transform' });
  };
})();
