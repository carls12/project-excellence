/* Berichte: Entwurf bearbeiten, Vorschau, endgültig speichern, teilen, Archiv */
(function () {
  const PX = window.PX, S = PX.stats, st = PX.store, U = PX.ui, R = PX.report, { $, esc, icon, btn, area, lbl, toast, acts } = U, { head, empty, clamp } = PX.viewHelp;
  let cur = null; // zuletzt erzeugtes PDF: {blob, name, title, key, stamp}
  const versions = p => st.all('report').filter(r => r.ptype === p.type && r.key === p.key);

  function list() {
    const now = S.today(), arch = st.all('report').sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
    return head('Berichte', 'Deine Rechenschaft, Woche für Woche. Du prüfst und verschickst jeden Bericht selbst.') + `
      <section class="card"><h2>Wochenberichte</h2><ul class="reps">${S.weeks().map(w => { const v = versions({ type: 'week', key: w.key }).length, d = st.get('draft:week:' + w.key), state = v ? `Endgültig gespeichert${v > 1 ? `, Version ${v}` : ''}` : w.to <= now ? 'Vorläufig, bitte prüfen' : w.from <= now ? `Läuft bis Sonntag, ${R.short(w.to)}` : `Ab ${R.short(w.from)}`; return `<li class="${v ? 'final' : w.to <= now ? 'due' : ''}"><div><b>KW ${w.week}</b><span>${R.short(w.from)} – ${R.de(w.to)}</span></div><span>${state}</span>${w.from <= now || d ? `<a class="btn small" href="#berichte/week/${w.key}">${v ? 'Ansehen oder korrigieren' : 'Bearbeiten'}</a>` : ''}</li>`; }).join('')}</ul></section>
      <section class="card"><h2>Tages- und Gesamtbericht</h2><div class="btns"><input type="date" id="repday" aria-label="Tag" min="${PX.START}" max="${PX.END}" value="${clamp(now)}">${btn('dayrep', 'Tagesbericht')}<a class="btn" href="#berichte/total/gesamt">Gesamtbericht</a></div></section>
      <section class="card"><h2>Archiv</h2>${arch.length ? `<ul class="reps">${arch.map(r => `<li class="final"><div><b>${esc(r.badge)}${r.version > 1 ? ', aktualisierte Version ' + r.version : ''}</b><span>${esc(r.label)}</span></div><span>gespeichert am ${new Date(r.createdAt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}</span><a class="btn small" href="#berichte/archiv/${r.id.slice(7)}">Öffnen</a></li>`).join('')}</ul>` : empty('Endgültig gespeicherte Berichte erscheinen hier mit Datum.')}</section>`;
  }
  const bar = fin => `<div class="btns rbar">${btn('repshare', 'Teilen', { i: 'share', c: 'primary' })}${btn('repdown', 'Herunterladen', { i: 'down' })}${fin ? '' : btn('repfinal', 'Endgültig speichern', { i: 'check', c: 'gold' })}</div>`;
  const stage = '<section class="card stage"><div class="ch"><h2>Vorschau</h2><span id="pvinfo" class="muted" role="status"></span></div><div id="pv"><p class="empty">Die Vorschau wird erstellt …</p></div></section>';

  function editor(type, key) {
    if (type === 'week' && !S.weeks().some(w => w.key === key) || type === 'day' && !PX.DAYS.includes(key)) return list();
    const p = R.period(type, key), d = R.draft(p), n = versions(p).length, f = g => R.FIELDS.filter(x => (x[2] === 1) === g).map(([k, l]) => lbl(l.replace('Ziele dieses Zeitraums', type === 'week' ? 'Ziele dieser Woche' : l), area(k, d[k], R.NA, k === 'intro' || k === 'spirit' ? 5 : 3, `data-save="${R.draftId(p)}|draft|${k}" data-rep`))).join('');
    return { html: head(p.badge, `${p.label}${n ? ` · zuletzt gespeichert als Version ${n}` : ' · vorläufig'}`, `<a class="btn" href="#berichte">${icon('left')}<span>Alle Berichte</span></a>`) + bar() + `<div class="editor"><div class="stack"><section class="card"><h2>Titelblatt</h2>${f(true)}</section><section class="card"><h2>Wandel mit Gott und Bilanz</h2><p class="muted">Alle Zahlen, Tabellen und Diagramme kommen aus deinen Einträgen. Was du leer lässt, steht als „noch nicht erfasst“ im Bericht.</p>${f(false)}</section></div>${stage}</div>`, after: () => refresh(p) };
  }
  function archived(id) {
    const r = st.get('report:' + id); if (!r) return list();
    return { html: head(esc(r.badge), `${esc(r.label)} · Version ${r.version}, gespeichert am ${new Date(r.createdAt).toLocaleDateString('de-DE')}`, `<a class="btn" href="#berichte">${icon('left')}<span>Alle Berichte</span></a>`) + bar(true) + stage, after: async () => {
      cur = null; const f = await st.getFile(r.fileId); if (!f) { $('#pv').innerHTML = empty('Dieses PDF ist auf diesem Gerät nicht gespeichert. Es steckt in einem Backup „mit Dateien“ von dem Gerät, auf dem du es erstellt hast.'); return; }
      cur = { blob: f.blob, name: f.name, title: r.title, final: true }; await R.preview(f.blob, $('#pv')); } };
  }
  let seq = 0;
  async function refresh(p) {
    const me = ++seq; cur = null; const i = $('#pvinfo'); if (i) i.textContent = 'wird aktualisiert …';
    try {
      const b = await R.build(p); if (me !== seq) return; cur = { ...b, title: p.title, v: st.version, p };
      const el = $('#pv'); if (el) { await R.preview(b.blob, el); if (me === seq && $('#pvinfo')) $('#pvinfo').textContent = `${b.pages} Seiten`; }
    } catch (e) { console.error(e); if (me === seq && $('#pv')) { $('#pv').innerHTML = empty('Die Vorschau konnte nicht erstellt werden: ' + esc(e.message)); if ($('#pvinfo')) $('#pvinfo').textContent = ''; } }
  }
  const route = () => { const [, t, k] = location.hash.slice(1).split('/'); return t && t !== 'archiv' ? R.period(t, k) : null; };
  async function fresh() { const p = route(); if (!p) return cur; if (!cur || cur.v !== st.version) { const b = await R.build(p); cur = { ...b, title: p.title, v: st.version, p }; } return cur; }
  let deb; document.addEventListener('px-draft', () => { clearTimeout(deb); deb = setTimeout(() => { const p = route(); if (p && $('#pv')) refresh(p); }, 900); });

  Object.assign(acts, {
    dayrep: () => { const v = $('#repday').value; if (PX.DAYS.includes(v)) location.hash = '#berichte/day/' + v; else toast('Bitte einen Tag zwischen 25.12. und 12.02. wählen.', true); },
    repshare: async () => { const c = await fresh(); if (!c) return toast('Das PDF ist noch nicht bereit.', true); await U.shareFile(c.blob, c.name, c.title); },
    repdown: async () => { const c = await fresh(); if (!c) return toast('Das PDF ist noch nicht bereit.', true); U.download(c.blob, c.name); },
    repfinal: async b => {
      const p = route(), n = versions(p).length + 1; if (p.to > S.today() && !await U.confirmBox('Zeitraum noch nicht vorbei', 'Dieser Zeitraum läuft noch. Willst du den Bericht trotzdem jetzt endgültig speichern? Spätere Änderungen werden als neue Version abgelegt.', 'Jetzt speichern')) return;
      b.disabled = true;
      try { const r = await R.build(p, { version: n }), id = st.uid(), fileId = 'report-' + id; await st.putFile({ id: fileId, name: r.name, kind: 'bericht', type: 'application/pdf', createdAt: new Date().toISOString(), blob: r.blob }); await st.put({ id: 'report:' + id, type: 'report', ptype: p.type, key: p.key, badge: p.badge, label: p.label, title: p.title, version: n, fileId, createdAt: new Date().toISOString() }, true); location.hash = '#berichte/archiv/' + id; toast(n > 1 ? `Als aktualisierte Version ${n} gespeichert.` : 'Endgültig gespeichert. Du kannst den Bericht jetzt teilen.'); } finally { b.disabled = false; }
    }
  });
  /* Ab Sonntag liegt für jede begonnene Woche ein vorläufiger Bericht bereit, auch wenn die App zu war */
  PX.ensureDrafts = () => { const now = S.today(); for (const w of S.weeks()) if (w.to <= now && !(st.get('draft:week:' + w.key) || {}).autoAt) st.patch('draft:week:' + w.key, 'draft', { autoAt: new Date().toISOString() }, true); };
  PX.views.berichte = (t, k) => !t ? list() : t === 'archiv' ? archived(k) : ['week', 'day', 'total'].includes(t) ? editor(t, k) : list();
})();
