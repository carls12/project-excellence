/* Kleine SVG-Diagramme. Platzhalter: <div data-chart="name"></div>, gezeichnet in tatsächlicher Breite. */
(function () {
  const PX = window.PX, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = (n, d = 1) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: d });
  function ticks(max, n = 4) {
    if (!(max > 0)) return [0, 1];
    const raw = max / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(k => k * p >= raw) * p, r = [];
    for (let v = 0; v < max + s * .999; v += s) r.push(+v.toFixed(6)); return r;
  }
  const colTop = (x, y, w, h) => { const r = Math.min(4, w / 2, h); return h <= 0 ? '' : `M${x},${y + h}V${y + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${y + h}z`; };
  const barEnd = (x, y, w, h) => { const r = Math.min(4, h / 2, w); return w <= 0 ? '' : `M${x},${y}h${w - r}q${r},0 ${r},${r}v${h - 2 * r}q0,${r} ${-r},${r}H${x}z`; };
  const legend = l => `<div class="legend">${l.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join('')}</div>`;

  /* Soll (hell) und Ist (Farbe) je Zeile */
  function bars(w, { rows, unit, aria }) {
    const H = 42, L = 46, R = 58, max = Math.max(1, ...rows.flatMap(r => [r.ist, r.soll])), sx = v => v / max * (w - L - R);
    const g = rows.map((r, i) => { const y = i * H + 8, tip = `${r.label}: ${nf(r.ist)} ${unit} geleistet, ${nf(r.soll)} ${unit} geplant`;
      return `<g class="hit" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}"><rect x="0" y="${y - 6}" width="${w}" height="${H - 2}" fill="transparent"/>
      <text x="0" y="${y + 17}" class="ct strong">${esc(r.label)}</text><path d="${barEnd(L, y, sx(r.soll), 11)}" fill="var(--soll)"/><path d="${barEnd(L, y + 13, sx(r.ist), 11)}" fill="${r.color}"/>
      <text x="${L + sx(r.ist) + 6}" y="${y + 23}" class="ct">${nf(r.ist)} ${unit}</text></g>`; }).join('');
    return `<svg width="${w}" height="${rows.length * H + 4}" role="group" aria-label="${esc(aria)}">${g}</svg>`;
  }
  function columns(w, { rows, unit, aria }) {
    const h = 220, L = 40, B = 26, T = 12, tk = ticks(Math.max(...rows.flatMap(r => [r.ist, r.soll]))), top = tk[tk.length - 1], y = v => T + (h - T - B) * (1 - v / top), bw = (w - L) / rows.length, c = Math.min(18, bw / 2 - 4);
    const grid = tk.map(v => `<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ct">${nf(v)}</text>`).join('');
    const g = rows.map((r, i) => { const m = L + bw * (i + .5), tip = `${r.label}: ${nf(r.ist)} ${unit} geleistet, ${nf(r.soll)} ${unit} geplant`;
      return `<g class="hit" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}"><rect x="${m - bw / 2}" y="${T}" width="${bw}" height="${h - T - B}" fill="transparent"/><path d="${colTop(m - c - 1, y(r.soll), c, y(0) - y(r.soll))}" fill="var(--soll)"/><path d="${colTop(m + 1, y(r.ist), c, y(0) - y(r.ist))}" fill="var(--ist)"/><text x="${m}" y="${h - 8}" text-anchor="middle" class="ct">${esc(r.label)}</text></g>`; }).join('');
    return `<svg width="${w}" height="${h}" role="group" aria-label="${esc(aria)}">${grid}${g}</svg>`;
  }
  /* points: [{x, y, tip}], optional ref: gestrichelte Planlinie [{x,y}] */
  function line(w, { points, ref, color, max, unit, xl, xmin, xmax, aria, refName }) {
    const h = 210, L = 44, B = 26, T = 16, R = 46, tk = max === 100 ? [0, 25, 50, 75, 100] : ticks(Math.max(max || 0, ...points.map(p => p.y))), top = tk[tk.length - 1];
    const y = v => T + (h - T - B) * (1 - v / top), x = v => L + (w - L - R) * (xmax === xmin ? .5 : (v - xmin) / (xmax - xmin)), path = l => l.map((p, i) => `${i ? 'L' : 'M'}${x(p.x)},${y(p.y)}`).join('');
    const grid = tk.map(v => `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ct">${nf(v)}</text>`).join('') + xl.map(([v, t]) => `<text x="${x(v)}" y="${h - 6}" text-anchor="middle" class="ct">${esc(t)}</text>`).join('');
    const e = points[points.length - 1];
    return `<svg width="${w}" height="${h}" role="group" aria-label="${esc(aria)}">${grid}${ref ? `<path d="${path(ref)}" fill="none" stroke="var(--ink2)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${x(ref[ref.length - 1].x)}" y="${y(ref[ref.length - 1].y) - 6}" text-anchor="end" class="ct">${esc(refName)}</text>` : ''}
      <path d="${path(points)}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${points.map(p => `<g class="hit" tabindex="0" data-tip="${esc(p.tip)}" aria-label="${esc(p.tip)}"><circle cx="${x(p.x)}" cy="${y(p.y)}" r="13" fill="transparent"/>${p.dot === false ? '' : `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="4.5" fill="${color}" stroke="var(--card)" stroke-width="2"/>`}</g>`).join('')}
      ${e ? `<text x="${x(e.x) + 9}" y="${y(e.y) + 4}" class="ct strong">${nf(e.y, 0)}${unit}</text>` : ''}</svg>`;
  }
  const kinds = { bars, columns, line }, ro = new ResizeObserver(es => es.forEach(e => { const el = e.target, w = Math.floor(e.contentRect.width); if (w && el._w !== w) draw(el, w); }));
  function draw(el, w) { el._w = w; el.querySelector('.plot').innerHTML = kinds[el._spec.kind](w, el._spec); }
  function mount(scope, specs) {
    ro.disconnect();
    scope.querySelectorAll('[data-chart]').forEach(el => { el._spec = specs[el.dataset.chart]; if (!el._spec) return; el.innerHTML = (el._spec.legend ? legend(el._spec.legend) : '') + '<div class="plot"></div>'; draw(el, Math.floor(el.clientWidth)); ro.observe(el); });
  }
  // Tooltip für Maus, Touch und Tastatur
  let tip; const hide = () => { if (tip) tip.hidden = true; };
  function show(e) {
    const g = e.target.closest && e.target.closest('[data-tip]'); if (!g) return hide();
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.append(tip); }
    tip.textContent = g.dataset.tip; tip.hidden = false;
    const b = g.getBoundingClientRect(), w = tip.offsetWidth, cx = e.type === 'focusin' ? b.left + b.width / 2 : e.clientX, cy = e.type === 'focusin' ? b.top : e.clientY;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, cx - w / 2)) + 'px'; tip.style.top = Math.max(8, cy - tip.offsetHeight - 12) + 'px';
  }
  ['pointermove', 'pointerdown', 'focusin'].forEach(t => document.addEventListener(t, show)); document.addEventListener('scroll', hide, true);
  PX.charts = { mount, nf, esc };
})();
