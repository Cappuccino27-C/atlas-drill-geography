/* ---------- the one shared map ---------- */
const WM = (() => {
  const frame = document.createElement('div');
  frame.className = 'mapframe';
  const countries = ALL.filter(c => c.d).map(c => `<path class="c" data-c="${c.code}" d="${c.d}"></path>`).join('');
  const markers = ALL.filter(c => c.marker).map(c => `<circle class="m" data-c="${c.code}" cx="${c.marker[0]}" cy="${c.marker[1]}" r="3"></circle>`).join('');
  frame.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label=""><rect width="${W}" height="${H}" fill="transparent"></rect><g class="zg"><path class="bg" d="${DATA.bg}"></path><g class="cs">${countries}</g><g class="ms">${markers}</g></g></svg>
  <div class="zoomctl"><button type="button" data-z="in" aria-label="">+</button><button type="button" data-z="out" aria-label="">−</button><button type="button" data-z="fit" aria-label="">⤢</button></div>
  <div class="tip" hidden></div><div class="maplegend" hidden></div>`;
  const svg = select(frame.querySelector('svg'));
  const g = frame.querySelector('.zg');
  const tip = frame.querySelector('.tip');
  const legend = frame.querySelector('.maplegend');
  const els = {};
  frame.querySelectorAll('[data-c]').forEach(el => (els[el.dataset.c] = els[el.dataset.c] || []).push(el));
  let k = 1, region = 'World', clickHandler = null, hover = false;
  const circles = [...frame.querySelectorAll('circle.m')];
  function sizeMarkers() {
    const w = frame.clientWidth || W; const s = w / W;
    const r = Math.max(3.2, 5.5) / (k * s);
    for (const c of circles) c.setAttribute('r', r.toFixed(3));
  }
  const zm = zoom().scaleExtent([1, 60]).translateExtent([[-W * 0.1, -H * 0.1], [W * 1.1, H * 1.1]]).clickDistance(5)
    .on('zoom', e => { k = e.transform.k; g.setAttribute('transform', e.transform); sizeMarkers(); });
  svg.call(zm).on('dblclick.zoom', null);
  new ResizeObserver(sizeMarkers).observe(frame);
  function zoomBox([x0, y0, x1, y1], fill = 0.9, maxK = 60, dur = 650) {
    const w = Math.max(x1 - x0, 1), h = Math.max(y1 - y0, 1);
    // account for the frame's aspect so the box fills the visible area
    const fw = frame.clientWidth || W, fh = frame.clientHeight || H;
    const vs = Math.min(fw / W, fh / H); const visW = fw / vs, visH = fh / vs;
    const kk = Math.max(1, Math.min(maxK, fill * Math.min(visW / w, visH / h)));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const t = zoomIdentity.translate(W / 2 - kk * cx, H / 2 - kk * cy).scale(kk);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (dur && !reduce) svg.transition().duration(dur).call(zm.transform, t); else svg.call(zm.transform, t);
  }
  frame.querySelector('.zoomctl').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.z === 'in') svg.transition().duration(250).call(zm.scaleBy, 1.8);
    else if (b.dataset.z === 'out') svg.transition().duration(250).call(zm.scaleBy, 1 / 1.8);
    else api.fitRegion();
  });
  frame.addEventListener('click', e => {
    const el = e.target.closest('[data-c]'); if (!el || el.classList.contains('out')) return;
    if (clickHandler) clickHandler(el.dataset.c, e);
  });
  frame.addEventListener('pointermove', e => {
    if (!hover) return;
    const el = e.target.closest('[data-c]');
    if (!el || el.classList.contains('out')) { tip.hidden = true; return; }
    const r = frame.getBoundingClientRect();
    tip.textContent = cn(BY[el.dataset.c]); tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.hidden = false;
  });
  frame.addEventListener('pointerleave', () => { tip.hidden = true; });
  const STATE = ['s-good', 's-ok', 's-bad', 's-target', 's-sel', 's-alt', 'p1', 'p2', 'p3', 'p4', 'pulse'];
  function relabel() {
    frame.querySelector('svg').setAttribute('aria-label', t('map.aria'));
    frame.querySelector('[data-z="in"]').setAttribute('aria-label', t('map.zoomIn'));
    frame.querySelector('[data-z="out"]').setAttribute('aria-label', t('map.zoomOut'));
    frame.querySelector('[data-z="fit"]').setAttribute('aria-label', t('map.fit'));
  }
  const api = {
    el: frame,
    mount(host, opts = {}) {
      host.appendChild(frame); relabel();
      hover = !!opts.hover; clickHandler = opts.onClick || null;
      frame.classList.toggle('clicky', !!opts.onClick);
      tip.hidden = true; legend.hidden = true;
      requestAnimationFrame(sizeMarkers);
    },
    setRegion(r) {
      region = r;
      for (const c of ALL) for (const el of els[c.code] || []) el.classList.toggle('out', !inRegion(c, r));
    },
    fitRegion(dur) { zoomBox(regionBox(region), region === 'World' ? 1 : 0.95, 60, dur); },
    region() { return region; },
    clear() { for (const list of Object.values(els)) for (const el of list) el.classList.remove(...STATE); },
    set(code, cls) { for (const el of els[code] || []) { el.classList.remove(...STATE); if (cls) el.classList.add(...cls.split(' ')); } },
    flash(code) { for (const el of els[code] || []) { el.classList.remove('flash'); void el.getBBox(); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 750); } },
    focus(code, ctx = 0.3, dur) {
      const c = BY[code]; let [x0, y0, x1, y1] = c.bbox;
      const minW = 34, minH = 22; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const w = Math.max(x1 - x0, minW), h = Math.max(y1 - y0, minH);
      zoomBox([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], ctx, 14, dur);
    },
    focusPair(a, b) {
      const A = BY[a].bbox, B = BY[b].bbox;
      const x0 = Math.min(A[0], B[0]), y0 = Math.min(A[1], B[1]), x1 = Math.max(A[2], B[2]), y1 = Math.max(A[3], B[3]);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(x1 - x0, 60), h = Math.max(y1 - y0, 40);
      zoomBox([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], 0.8, 14);
    },
    legend(html) { legend.innerHTML = html || ''; legend.hidden = !html; },
  };
  return api;
})();
