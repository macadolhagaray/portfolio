(function () {
  const D = window.PORTFOLIO;
  const $ = (id) => document.getElementById(id);

  // Tiny element builder: h('div', {class: 'x', onclick: fn}, child, 'text', ...)
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  // Image of a piece: the browser picks the light version when it is enough.
  // sizes: how wide it is shown. The ratio reserves its place while it loads.
  const pic = (x, sizes, style) => h('img', {
    alt: '', loading: 'lazy', decoding: 'async', sizes: x.s ? sizes : null,
    srcset: x.s ? `${x.s} ${Math.min(480, x.w)}w, ${x.src} ${x.w}w` : null, src: x.src,
    style: { ...(x.w ? { aspectRatio: `${x.w} / ${x.h}` } : {}), ...style }
  });
  // Width of a piece shown at a given height.
  const wide = (x, height) => `${Math.round(height * (x.w ? x.w / x.h : 1))}px`;

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const pieceCount = (p) => p.sections.reduce((t, s) =>
    t + (s.items ? s.items.length : s.cars.reduce((a, c) => a + c.length, 0)), 0);
  const byId = (id) => D.projects.find((p) => p.id === id);

  /* ---------- Peek strip + logos (doubled for a seamless loop) ---------- */
  $('peek').append(...D.featured.concat(D.featured).map((k, i) =>
    h('button', {
      type: 'button', class: 'unbutton peek__item lift', 'aria-label': `Ver proyecto: ${byId(k.id).brand}`,
      'aria-hidden': i >= D.featured.length ? 'true' : null, tabindex: i >= D.featured.length ? '-1' : null,
      onclick: () => openProject(k.id)
    }, pic(k.item, `(max-width: 640px) 150px, ${wide(k.item, 320)}`))
  ));

  $('logos').append(...D.logos.concat(D.logos).map((l, i) =>
    h('img', {
      class: 'logo', src: l.src, alt: i >= D.logos.length ? '' : l.name, style: { height: l.h + 'px' }, loading: 'lazy'
    })
  ));

  /* ---------- Moving strips (work preview + logos) ----------
     Both move at the same speed. With the mouse over a strip, its position
     steers it: right half forwards, left half backwards, faster towards the
     edges, still in the middle. On touch screens the strip can be dragged. */
  const SPEED = 40; // px per second
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function strip(track, count) {
    const band = track.parentElement;
    let x = 0, v = 0, target = null, period = 0, drag = null, moved = 0, last = performance.now();
    const base = () => (calm.matches ? 0 : SPEED);
    const measure = () => { const k = track.children; period = k[count] ? k[count].offsetLeft - k[0].offsetLeft : 0; };
    measure();
    track.addEventListener('load', measure, true);
    addEventListener('resize', measure);

    band.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = band.getBoundingClientRect();
      const rel = ((e.clientX - r.left) / r.width) * 2 - 1; // -1 left edge … 1 right edge
      const dead = 0.12;
      target = Math.abs(rel) < dead ? 0 : Math.sign(rel) * ((Math.abs(rel) - dead) / (1 - dead)) * SPEED * 8;
    });
    band.addEventListener('pointerleave', () => { target = null; });

    band.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      drag = e.clientX; moved = 0;
    });
    addEventListener('pointermove', (e) => {
      if (drag == null) return;
      x += e.clientX - drag; moved += Math.abs(e.clientX - drag); drag = e.clientX;
    });
    addEventListener('pointerup', () => { drag = null; });
    addEventListener('pointercancel', () => { drag = null; });
    // A drag should not count as a tap on the piece under the finger.
    band.addEventListener('click', (e) => { if (moved > 8) { e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);

    // Rests while the strip is off screen.
    let on = true;
    new IntersectionObserver(([e]) => {
      const back = e.isIntersecting && !on; on = e.isIntersecting;
      if (back) { last = performance.now(); requestAnimationFrame(tick); }
    }).observe(band);
    function tick(now) {
      if (!on) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const goal = drag != null ? 0 : target ?? base();
      v += (goal - v) * Math.min(1, dt * 5);
      x -= v * dt;
      if (period) { x %= period; if (x > 0) x -= period; }
      track.style.transform = `translate3d(${x}px,0,0)`;
      requestAnimationFrame(tick);
    }
    tick(last);
  }

  strip($('peek'), D.featured.length);
  strip($('logos'), D.logos.length);

  // "Oct 2023 — Actualidad · 3 años y 2 meses"
  const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const ym = (s) => { const [y, m] = s.split('-').map(Number); return { y, m }; };
  const label = (d) => `${MONTHS[d.m - 1]} ${d.y}`;
  function spent(from, to) {
    const now = new Date();
    const end = to || { y: now.getFullYear(), m: now.getMonth() + 1 };
    const total = Math.max(1, (end.y - from.y) * 12 + (end.m - from.m));
    const y = Math.floor(total / 12), m = total % 12;
    const parts = [y && plural(y, 'año', 'años'), m && plural(m, 'mes', 'meses')].filter(Boolean);
    return parts.join(' y ');
  }
  $('jobs').append(...D.jobs.map((j) => {
    const from = ym(j.from), to = j.to && ym(j.to);
    return h('div', {},
      h('p', { class: 'when' }, `${label(from)} — ${to ? label(to) : 'Actualidad'}`,
        h('span', { class: 'when__spent' }, spent(from, to))),
      h('p', { class: 'what' }, `${j.role}, ${j.where}`));
  }));

  /* ---------- Tools: icon + bar that fills to the level ---------- */
  const icon = (t) => h('img', { class: 'skill__icon', src: t.logo, alt: '', loading: 'lazy' });
  const skills = D.tools.map((t) => {
    const fill = h('span', { class: 'skill__fill' });
    const pct = h('span', { class: 'skill__pct' }, '0%');
    const row = h('li', { class: 'skill' },
      icon(t),
      h('div', { class: 'skill__main' },
        h('p', { class: 'skill__name' }, t.name, pct),
        h('div', { class: 'skill__bar', role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': t.level, 'aria-label': `${t.name}: nivel ${t.level}%` }, fill)));
    let anim = 0;
    row.fillTo = (instant) => {
      fill.style.transition = 'none'; fill.style.width = '0%';
      void fill.offsetWidth;
      fill.style.transition = instant ? 'none' : ''; fill.style.width = t.level + '%';
      // Count the percentage up with the bar.
      cancelAnimationFrame(anim);
      const start = performance.now(), dur = instant ? 0 : 1100;
      (function step(now) {
        const k = dur ? Math.min(1, (now - start) / dur) : 1;
        pct.textContent = Math.round(t.level * (1 - Math.pow(1 - k, 3))) + '%';
        if (k < 1) anim = requestAnimationFrame(step);
      })(start);
    };
    row.addEventListener('mouseenter', () => row.fillTo(calm.matches));
    return row;
  });
  $('skills').append(...skills);
  $('skills-ai').append(...D.ai.map((t) => h('li', { class: 'skill-chip' }, icon(t), t.name)));
  // Bars fill when the list scrolls into view (and again on hover).
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    skills.forEach((row, i) => setTimeout(() => row.fillTo(calm.matches), calm.matches ? 0 : i * 90));
    seen.disconnect();
  }), { threshold: 0.3 });
  seen.observe($('skills'));

  /* ---------- Filter tabs, folders + cards ---------- */
  // mode 'cat': a type-of-project folder lists its projects as cards below.
  // mode 'client': a client folder opens that client's project directly.
  // Nothing is listed until a folder is chosen.
  let mode = 'cat';
  let current = null;
  const matches = (p, key) => (mode === 'cat' ? p.cats.includes(key) : p.client === key);
  const secCat = (p, s) => s.cat || p.cats[0];

  // With a type of project selected, a project shows only that type's sections
  // (e.g. "Banners web" opens Faber-Castell with just its desktop and mobile banners).
  function viewOf(p) {
    if (mode !== 'cat' || !current) return p;
    const sections = p.sections.filter((s) => secCat(p, s) === current);
    const all = sections.flatMap((s) => s.items || s.cars.flat());
    // Cover: banners prefer a wide piece, audiovisual a video, the rest an upright image.
    // Branding: the logo closest to square, framed by the brand's main colour.
    const squarest = (list) => list.slice().sort((a, b) => Math.abs(Math.log(a.r || 1)) - Math.abs(Math.log(b.r || 1)))[0];
    const cover = current === 'Banners Web' ? all.find((x) => x.wide) || all[0]
      : current === 'Audiovisual' ? all.find((x) => x.video) || all[0]
      : current === 'Branding' ? squarest((sections.find((s) => s.kind === 'logos') || sections[0]).items)
      : all.find((x) => !x.video && !x.wide) || all.find((x) => !x.video) || all[0];
    return { ...p, sections, cover };
  }

  // Preview proportions per type of project.
  const SHAPE = {
    'Social Media': '3 / 4', Branding: '1 / 1', 'Email Marketing': '9 / 16',
    'Meta & Google Ads': '3 / 4', 'Banners Web': '16 / 9', Audiovisual: '9 / 16'
  };

  const tabs = [...document.querySelectorAll('.filter__tab')];
  function setMode(next) {
    mode = next; current = null;
    tabs.forEach((t) => {
      const on = t.dataset.mode === mode;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on) $('folders').setAttribute('aria-labelledby', t.id);
    });
    renderFolders(); renderCards();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => setMode(t.dataset.mode));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus(); setMode(next.dataset.mode);
    });
  });

  function renderFolders() {
    // Type folders show how many projects they hold; client folders, how many pieces.
    const entries = mode === 'cat'
      ? D.categories.map(([key, label]) => [key, label, D.projects.filter((p) => matches(p, key)).length]).filter((e) => e[2] > 0)
      : D.projects.map((p) => [p.id, p.client, pieceCount(p)]);
    $('folders').replaceChildren(...entries.map(([key, label, n]) => {
      const attrs = mode === 'cat'
        ? { 'aria-pressed': String(key === current), onclick: () => { current = key === current ? null : key; renderFolders(); renderCards(); showCards(); } }
        : { 'aria-label': `${label}: abrir proyecto (${plural(n, 'pieza', 'piezas')})`, 'aria-haspopup': 'dialog', onclick: () => openProject(key) };
      return h('button', { type: 'button', class: 'unbutton folder', ...attrs },
        h('span', { class: 'folder__icon', 'aria-hidden': 'true' },
          h('span', { class: 'folder__tab' }), h('span', { class: 'folder__body' }), h('span', { class: 'folder__count' }, n)),
        h('span', { class: 'folder__label' }, label)
      );
    }));
  }

  // On phones, bring the cards into view after choosing a folder.
  function showCards() {
    if (current && matchMedia('(max-width: 640px)').matches) $('cards').scrollIntoView({ block: 'start' });
  }

  function renderCards() {
    const list = mode === 'cat' && current ? D.projects.filter((p) => matches(p, current)).map(viewOf) : [];
    const shape = SHAPE[current] || '3 / 4';
    const [w, hgt] = shape.split(' / ').map(Number);
    $('cards').className = 'cards' + (w < hgt * 0.7 ? ' cards--tall' : w > hgt * 1.2 ? ' cards--wide' : '');
    $('cards').replaceChildren(...list.map((p, i) => {
      const c = p.cover;
      // The image fills the preview; only a brand logo is shown whole, on its brand colour.
      const fit = current === 'Branding' && p.palette ? 'contain' : 'cover';
      const pos = current === 'Email Marketing' ? 'top' : 'center';
      const media = c.video
        ? h('video', { src: c.src + '#t=0.1', muted: true, playsinline: true, loop: true, preload: 'metadata', 'aria-hidden': 'true' })
        : pic(c, w > hgt ? '(max-width: 640px) 92vw, 560px' : '(max-width: 640px) 40vw, 380px', { objectFit: fit, objectPosition: pos, aspectRatio: 'auto' });
      if (c.video) media.muted = true;
      const card = h('button', {
        type: 'button', class: 'unbutton card', style: { animationDelay: i * 70 + 'ms' },
        onclick: () => openProject(p.id, p)
      },
        h('div', { class: 'card__media', style: { aspectRatio: shape, background: current === 'Branding' && p.palette ? p.palette[0][1] : null } }, media),
        h('div', { class: 'card__body' },
          h('h3', { class: 'card__title' }, p.brand),
          h('span', { class: 'card__btn' }, 'Ver proyecto ', h('span', { 'aria-hidden': 'true' }, '→')))
      );
      // Video covers play while the pointer is over the card.
      if (c.video) {
        card.addEventListener('mouseenter', () => media.play().catch(() => {}));
        card.addEventListener('mouseleave', () => media.pause());
      }
      return card;
    }));
  }

  renderFolders();
  renderCards();

  /* ---------- Project modal ---------- */
  // The phone's Back button closes what is open (enlarged piece, then project)
  // instead of leaving the site.
  const layers = [];
  try { history.replaceState(null, ''); } catch (e) { /* not available */ }
  const openLayer = (close) => { layers.push(close); try { history.pushState({ layer: layers.length }, ''); } catch (e) { /* idem */ } };
  function closeLayer() {
    const close = layers.pop();
    if (!close) return;
    close();
    if (history.state && history.state.layer) history.back();
  }
  addEventListener('popstate', (e) => {
    const depth = (e.state && e.state.layer) || 0;
    while (layers.length > depth) layers.pop()();
  });

  const modal = $('modal');
  let lastFocus = null;

  // list: the slides you can move through once enlarged (the carousel, or the section's pieces).
  const zoomBtn = (x, cls, label, list, sizes) =>
    h('button', { type: 'button', class: 'unbutton ' + (cls || ''), 'aria-label': label, onclick: () => zoom(x.src, list) },
      pic(x, sizes || '(max-width: 640px) 92vw, 1060px'));
  const srcs = (items) => items.filter((x) => !x.video).map((x) => x.src);

  // Text colour that reads on a given swatch.
  const inkOn = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? 'var(--black)' : 'var(--cream)';
  };

  function renderSection(s, p) {
    let count = s.cars ? plural(s.cars.length, 'carrusel', 'carruseles') : plural(s.items.length, 'pieza', 'piezas');
    let body;
    switch (s.kind) {
      case 'logos':
        count = plural(s.items.length, 'versión', 'versiones');
        // Each logo grows in proportion to its width/height ratio, so all end up the same height.
        body = h('div', { class: 'brand-logos' }, s.items.map((x) => {
          const b = zoomBtn(x, 'brand-logo', 'Ampliar logo', srcs(s.items));
          b.style.flex = `${x.r || 1} 1 0`;
          return b;
        }));
        break;
      case 'palette':
        if (p.palette) {
          count = plural(p.palette.length, 'color', 'colores');
          body = [
            h('div', { class: 'swatches' }, p.palette.map(([name, hex]) => {
              const code = h('span', { class: 'swatch__hex' }, hex);
              return h('button', {
                type: 'button', class: 'unbutton swatch', style: { background: hex, color: inkOn(hex) },
                'aria-label': `${name} ${hex}: copiar código`,
                onclick: () => {
                  navigator.clipboard && navigator.clipboard.writeText(hex).catch(() => {});
                  code.textContent = 'Copiado'; setTimeout(() => { code.textContent = hex; }, 1200);
                }
              }, h('span', { class: 'swatch__name' }, name), code);
            })),
            h('p', { class: 'note' }, 'Tocá un color para copiar su código.')
          ];
        } else body = h('div', { class: 'fulls' }, s.items.map((x) => zoomBtn(x, '', 'Ampliar paleta', srcs(s.items))));
        break;
      case 'pattern':
        count = '';
        body = s.items.map((x) => h('button', {
          type: 'button', class: 'unbutton pattern', 'aria-label': 'Ampliar trama', onclick: () => zoom(x.src),
          style: { backgroundImage: `url("${x.src}")`, backgroundColor: p.palette ? p.palette[p.palette.length - 1][1] : 'var(--panel)' }
        }));
        break;
      case 'car':
        body = h('div', { class: 'cars' }, s.cars.map((c) => h('div', { class: 'cars__one' },
          h('div', { class: 'car car--slides' }, c.map((x) => zoomBtn(x, '', 'Ampliar placa', srcs(c), wide(x, 380)))),
          h('p', { class: 'note' }, `Carrusel · ${c.length} placas — deslizá para ver todas →`))));
        break;
      case 'grid':
        body = h('div', { class: 'masonry' }, s.items.map((x) => zoomBtn(x, '', 'Ampliar pieza', srcs(s.items), '(max-width: 640px) 40vw, 350px')));
        break;
      case 'full':
        body = h('div', { class: 'fulls' }, s.items.map((x) => zoomBtn(x, '', 'Ampliar pieza', srcs(s.items))));
        break;
      case 'story':
        body = h('div', { class: 'car car--stories' }, s.items.map((x) => zoomBtn(x, 'story lift', 'Ampliar historia', srcs(s.items), wide(x, 440))));
        break;
      case 'mail':
        body = [
          h('div', { class: 'car car--mails' }, s.items.map((x) => h('div', { class: 'mail', tabindex: '0' }, pic(x, '300px')))),
          h('p', { class: 'note' }, 'Scrolleá dentro de cada mailing para verlo completo.')
        ];
        break;
      case 'video':
        body = h('div', { class: 'car car--videos' }, s.items.map((x) =>
          h('video', { src: x.src + '#t=0.1', controls: true, playsinline: true, preload: 'metadata' })));
        break;
    }
    return h('section', { class: 'msec' },
      h('div', { class: 'msec__head' }, h('h4', {}, s.label), h('span', {}, count)),
      s.note ? h('p', { class: 'msec__note' }, s.note) : '',
      body);
  }

  function openProject(id, view) {
    const p = view || byId(id);
    if (!p) return;
    lastFocus = document.activeElement;
    // Big: the client. Small, above it: the project.
    $('modal-title').textContent = p.brand;
    $('modal-project').textContent = p.title;
    $('modal-long').textContent = p.long;
    $('modal-aporte').textContent = p.aporte;
    // Instagram account: only where the client's social media work is on view.
    const ig = p.instagram && p.sections.some((s) => s.cat === 'Social Media') ? p.instagram : '';
    $('modal-ig').hidden = !ig;
    if (ig) {
      $('modal-ig').href = ig;
      $('modal-ig').setAttribute('aria-label', `Ver el Instagram de ${p.brand} (se abre en otra pestaña)`);
    }
    $('modal-sections').replaceChildren(...p.sections.map((s) => renderSection(s, p)));
    modal.hidden = false;
    modal.querySelector('.modal__panel').scrollTop = 0;
    document.body.classList.add('no-scroll');
    $('modal-close').focus();
    openLayer(hideProject);
  }

  function hideProject() {
    modal.querySelectorAll('video').forEach((v) => v.pause());
    modal.hidden = true;
    $('modal-sections').replaceChildren();
    document.body.classList.remove('no-scroll');
    if (lastFocus) lastFocus.focus();
  }

  $('modal-close').addEventListener('click', closeLayer);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeLayer(); });

  /* ---------- Zoom ---------- */
  const zoomEl = $('zoom');
  let zoomReturn = null;
  let slides = [], at = 0;
  function showSlide() {
    $('zoom-img').src = slides[at];
    const many = slides.length > 1;
    $('zoom-prev').hidden = !many; $('zoom-next').hidden = !many;
    $('zoom-prev').disabled = at === 0; $('zoom-next').disabled = at === slides.length - 1;
    $('zoom-count').textContent = many ? `${at + 1} / ${slides.length}` : '';
    // Preload the next slide so moving forward feels instant.
    if (slides[at + 1]) new Image().src = slides[at + 1];
  }
  function go(step) {
    const next = at + step;
    if (next < 0 || next >= slides.length) return;
    at = next; showSlide();
  }
  function zoom(src, list) {
    zoomReturn = document.activeElement;
    slides = list && list.length ? list : [src];
    at = Math.max(0, slides.indexOf(src));
    showSlide();
    zoomEl.hidden = false;
    zoomEl.focus();
    openLayer(unzoom);
  }
  function unzoom() {
    zoomEl.hidden = true;
    $('zoom-img').removeAttribute('src');
    if (zoomReturn) zoomReturn.focus();
  }
  $('zoom-prev').addEventListener('click', () => go(-1));
  $('zoom-next').addEventListener('click', () => go(1));
  $('zoom-close').addEventListener('click', closeLayer);
  // Clicking the dark background (not the image or arrows) closes.
  zoomEl.addEventListener('click', (e) => { if (e.target === zoomEl) closeLayer(); });
  // Swipe left / right on touch screens.
  let touchX = null;
  zoomEl.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  zoomEl.addEventListener('touchend', (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });

  /* ---------- Mobile menu ---------- */
  const nav = document.querySelector('.nav');
  const navToggle = $('nav-toggle');
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  }
  navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $('nav-menu').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', (e) => { if (!nav.contains(e.target)) setMenu(false); });

  document.addEventListener('keydown', (e) => {
    if (!zoomEl.hidden && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); return;
    }
    if (e.key !== 'Escape') return;
    if (nav.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
    else closeLayer();
  });
})();
