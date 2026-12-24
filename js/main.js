/* Start, Navigation, Formulare, Backup und CSV */
(function () {
  const PX = window.PX, S = PX.stats, st = PX.store, U = PX.ui, { $, $$, esc, icon, toast, acts, num } = U, V = PX.views, ui = PX.viewState, R = PX.report;
  const NAV = [['heute', 'Heute', 'sun'], ['kalender', 'Kalender', 'cal'], ['klausuren', 'Klausuren', 'paper'], ['analyse', 'Analyse', 'chart'], ['glaube', 'Wandel mit Gott', 'flame'], ['berichte', 'Berichte', 'report'], ['einstellungen', 'Einstellungen', 'gear']];
  const parts = () => (location.hash.slice(1) || 'heute').split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
  let shown = '', day = S.today();

  function nav() {
    const c = parts()[0], a = ([k, t, i], x = '') => `<a href="#${k}" class="${x}" ${c === k || (c === 'fach' && k === 'heute') ? 'aria-current="page"' : ''}>${icon(i)}<span>${t}</span></a>`;
    $('#nav').innerHTML = `<div class="brand"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 34L17 8h6l11 26" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linejoin="round"/><path d="M20 32v-5M20 22v-4M20 13v-2" stroke="var(--gold)" stroke-width="2.500"/></svg><div><b>Project Excellence</b><span>Road to 1.0</span></div></div>` + NAV.map((n, i) => a(n, i > 3 ? 'late' : '')).join('') + `<button type="button" class="moreb" data-do="more" ${NAV.slice(4).some(n => n[0] === c) ? 'aria-current="page"' : ''}>${icon('more')}<span>Mehr</span></button>`;
  }
  function render(keep) {
    const [v, ...a] = parts(), f = V[v] || V.heute, o = f(...a), html = typeof o === 'string' ? o : o.html, m = $('#main'), y = scrollY, open = $$('details', m).map(d => d.open);
    m.innerHTML = `<div class="view v-${v}">${html}</div>`; nav();
    if (keep) { $$('details', m).forEach((d, i) => d.open = !!open[i]); scrollTo(0, y); } else scrollTo(0, 0);
    PX.charts.mount(m, (o && o.charts) || {}); if (o && o.after) o.after(); if (v === 'einstellungen') restoreList(); U.paintTimer();
    const n = NAV.find(x => x[0] === v); document.title = `${v === 'fach' ? a[0] : n ? n[1] : 'Heute'} – Project Excellence`; shown = location.hash;
  }
  let q; const queue = () => { if (q) return; q = requestAnimationFrame(() => { q = 0; const x = document.activeElement; if (x && x.closest && x.closest('#main') && /^(INPUT|TEXTAREA|SELECT)$/.test(x.tagName) && !x.closest('.seg')) return; const [v, t] = parts(); if (v === 'berichte' && t && shown === location.hash) return; render(true); }); };

  // Freitextfelder speichern sich selbst
  let sv = {}; const flush = () => Object.values(sv).forEach(f => f());
  const saveField = el => { const [id, type, k] = el.dataset.save.split('|'), key = id + k; if (sv[key]) { clearTimeout(sv[key].t); } const f = () => { clearTimeout(f.t); delete sv[key]; st.patch(id, type, { [k]: el.value }, true); if (el.hasAttribute('data-rep')) document.dispatchEvent(new Event('px-draft')); }; f.t = setTimeout(f, 500); sv[key] = f; };
  document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.save) saveField(e.target); });
  document.addEventListener('change', e => { const t = e.target; if (t.dataset.spmin) { const k = t.dataset.spmin, v = num(t.value) || 0; if (!(v >= 0 && v <= 600)) return toast('Bitte 0 bis 600 Minuten eingeben.', true); S.setMinutes({ id: 'spirit:' + k }, t.dataset.d, v, 'spirit').then(() => toast('Gespeichert.')); } });
  addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else if (S.today() !== day) { day = S.today(); PX.ensureDrafts(); queue(); } });
  setInterval(() => { if (S.today() !== day) { day = S.today(); PX.ensureDrafts(); queue(); } }, 30000);

  // ---------- Backup ----------
  const stamp = () => S.today();
  async function backup(files) { flush(); const d = await st.exportData(files), b = new Blob([JSON.stringify(d)], { type: 'application/json' }); U.download(b, `Project-Excellence_Backup_${stamp()}${files ? '_mit-Dateien' : ''}.json`); await st.patch('settings', 'settings', { lastBackup: new Date().toISOString() }); toast('Backup heruntergeladen. Bewahre die Datei sicher auf, sie enthält deine persönlichen Einträge.'); }
  async function restorePoint(force) {
    const l = (await st.allFiles()).filter(f => f.kind === 'backup').sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
    if (!force && l[0] && S.iso(new Date(l[0].createdAt)) === S.today()) return;
    const d = await st.exportData(false); if (!d.records.some(r => ['task', 'session', 'spirit', 'ak', 'error'].includes(r.type))) return;
    await st.putFile({ id: 'backup-' + st.uid(), kind: 'backup', name: `Sicherung ${stamp()}`, type: 'application/json', createdAt: new Date().toISOString(), blob: new Blob([JSON.stringify(d)], { type: 'application/json' }) });
    for (const f of l.slice(6)) await st.delFile(f.id);
  }
  async function restoreList() { const l = (await st.allFiles()).filter(f => f.kind === 'backup').sort((a, b) => a.createdAt < b.createdAt ? 1 : -1), el = $('#restore'); if (el) el.innerHTML = l.length ? l.map(f => `<div class="fileline"><span>${new Date(f.createdAt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}</span><button type="button" class="linkbtn" data-do="restore" data-id="${esc(f.id)}">Wiederherstellen</button></div>`).join('') : '<p class="empty">Die erste Sicherung entsteht, sobald du etwas eingetragen hast.</p>'; }

  // ---------- CSV ----------
  const cell = v => { let s = v == null ? '' : typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v); if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csvBlob = rows => new Blob(['\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const LOG = ['Datum', 'Block-ID', 'Block', 'Minuten', 'Seiten'], AK = ['Block-ID', 'Art', 'Datum', 'Punkte', 'Gesamtpunkte', 'Schreibdauer', 'Fehlerarten', 'Verbesserung'];
  function csv(kind) {
    let rows;
    if (kind === 'log') { const k = new Set([...st.all('session').filter(s => s.kind === 'study'), ...st.all('prog')].map(s => s.date + '|' + s.taskId)); rows = [LOG, ...[...k].sort().map(x => { const [d, id] = x.split('|'); return [d, id, (PX.taskById[id] || {}).title || '', S.seconds(id, d) / 60, S.pages(id, d)]; })]; }
    else if (kind === 'ak') rows = [AK, ...S.akResults().map(r => [r.task.id, r.kind || '', r.date || '', r.points, r.max, r.minutes, (r.errorKinds || []).join(', '), r.improve || ''])];
    else rows = [['Block-ID', 'Block', 'Fach', 'Ursprünglich', 'Geplant', 'Status', 'Erledigt am', 'Seiten', 'Minuten', 'Notiz', 'Offene Fragen'], ...PX.TASKS.map(t => { const r = S.taskRec(t.id); return [t.id, t.title, t.subject || '', t.date, S.effDate(t), S.STATUS[S.status(t)], r.done ? r.doneDate : '', S.pages(t.id), S.seconds(t.id) / 60, r.note || '', r.questions || '']; })];
    U.download(csvBlob(rows), `Project-Excellence_${{ log: 'Lernprotokoll', ak: 'Klausuren', tasks: 'Lernbloecke' }[kind]}_${stamp()}.csv`);
  }
  function parseCsv(t) { t = t.replace(/^\ufeff/, ''); const sep = (t.split(/\r?\n/)[0].match(/;/g) || []).length ? ';' : ',', rows = []; let r = [], c = '', qd = false; for (let i = 0; i < t.length; i++) { const x = t[i]; if (qd) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else qd = false; } else c += x; } else if (x === '"') qd = true; else if (x === sep) { r.push(c); c = ''; } else if (x === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; } else c += x; } if (c || r.length) { r.push(c); rows.push(r); } return rows.filter(x => x.some(Boolean)); }
  async function importCsv(text) {
    const [h, ...rows] = parseCsv(text), is = l => l.every((x, i) => h && h[i] === x), un = s => s.replace(/^'(?=[=+\-@])/, '');
    const day = v => { const m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(v); return m ? `${m[3]}-${m[2]}-${m[1]}` : v; }, okD = v => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && v <= S.today(), n = v => v === '' || v == null ? null : num(v), bad = v => v != null && !(v >= 0);
    if (!is(LOG) && !is(AK)) throw new Error('Diese CSV hat nicht die Spalten von „Lernprotokoll“ oder „Klausuren“.');
    // Erst alles prüfen, dann schreiben
    const jobs = rows.map((r, i) => { const z = `Zeile ${i + 2}: `; if (is(LOG)) { const d = day(r[0]), t = PX.taskById[r[1]], m = n(r[3]), p = n(r[4]); if (!t) throw new Error(z + 'unbekannte Block-ID.'); if (!okD(d)) throw new Error(z + 'ungültiges oder zukünftiges Datum.'); if (bad(m) || m > 960 || bad(p) || p > 40) throw new Error(z + 'Minuten oder Seiten sind ungültig.'); return async () => { if (m != null) await S.setMinutes(t, d, m); if (t.pages && p != null) await S.setPages(t, d, S.pages(t.id) - S.pages(t.id, d) + p); }; }
      const t = PX.taskById[r[0]], [pt, mx, mi] = [n(r[3]), n(r[4]), n(r[5])], d = day(r[2]); if (!t || t.type !== 'ak') throw new Error(z + 'unbekannte Klausur.'); if (!okD(d)) throw new Error(z + 'ungültiges oder zukünftiges Datum.'); if (!['', 'echt', 'ki'].includes(r[1])) throw new Error(z + 'Art muss „echt“ oder „ki“ sein.'); if ([pt, mx, mi].some(bad) || (pt != null && !(mx > 0))) throw new Error(z + 'Punkte oder Dauer sind ungültig.');
      return async () => { await st.patch('ak:' + t.id, 'ak', { taskId: t.id, subject: t.subject, n: t.n, kind: r[1] || null, date: d, points: pt, max: mx, minutes: mi, errorKinds: (r[6] || '').split(',').map(x => x.trim()).filter(Boolean), improve: un(r[7] || '') }); await st.patch('task:' + t.id, 'task', { taskId: t.id, done: true, doneDate: d }); }; });
    await restorePoint(true); for (const j of jobs) await j(); toast(`${jobs.length} Zeilen eingelesen.`);
  }

  // ---------- Formulare auf den Seiten ----------
  const forms = {
    settings: async fd => { const p = fd.get('pauses').split(/[,; ]+/).filter(Boolean).map(Number); if (p.some(x => !(x >= 0 && x <= 240))) return toast('Pausen bitte als Zahlen eingeben, zum Beispiel 15, 60, 15, 30.', true); if (['morning', 'dayStart', 'evening', 'sleep'].some(k => !fd.get(k))) return toast('Bitte alle Uhrzeiten ausfüllen.', true); await st.patch('settings', 'settings', { name: fd.get('name').trim() || 'Carlson', fullName: fd.get('fullName').trim() || 'Carlson Tantoh', morning: fd.get('morning'), dayStart: fd.get('dayStart'), evening: fd.get('evening'), sleep: fd.get('sleep'), pauses: p, sound: !!fd.get('sound') }); toast('Einstellungen gespeichert.'); },
    format: async (fd, how, f) => { const id = f.dataset.s, g = fd.getAll('grade'), m = fd.getAll('gmin'), scale = g.map((x, i) => ({ grade: x.trim(), min: m[i].trim() === '' ? '' : num(m[i]) })), a = num(fd.get('examMin')), c = num(fd.get('corrMin')); if (!(a > 0) || !(c >= 0)) return toast('Bitte gültige Minuten eintragen.', true); if (scale.some(r => r.min !== '' && !(r.min >= 0 && r.min <= 100))) return toast('Prozentwerte müssen zwischen 0 und 100 liegen.', true); await st.patch('subject:' + id, 'subject', { examMin: a, corrMin: c, examPoints: fd.get('examPoints').trim(), examFormat: fd.get('examFormat').trim(), scale: scale.some(r => r.min !== '') ? scale : [] }); toast('Prüfungsformat gespeichert.'); },
    real: async (fd, how, f) => { const s = f.dataset.s, before = S.today() < PX.byId[s].exam; await st.patch('real:' + s, 'real', { done: !before && !!fd.get('done'), minutes: num(fd.get('minutes')), grade: fd.get('grade').trim(), note: fd.get('note').trim() }); toast('Prüfung gespeichert.'); },
    material: async (fd, how, f) => { const id = 'subject:' + f.dataset.s, url = U.safeUrl(fd.get('url')), files = await U.saveFiles(fd.getAll('files'), 'material'), c = S.subj(f.dataset.s); if (fd.get('url').trim() && !url) return toast('Der Link ist ungültig.', true); if (!files.length && !url) return toast('Wähle eine Datei oder trage einen Link ein.', true); await st.patch(id, 'subject', { files: [...(c.files || []), ...files], links: url ? [...c.links, { name: fd.get('name').trim(), url }] : c.links }); toast('Lernmaterial gespeichert.'); },
    import: async (fd, how) => {
      const f = fd.get('file'); if (!f || !f.size) return toast('Bitte zuerst eine Backup-Datei wählen.', true); let d; try { d = JSON.parse(await f.text()); } catch { return toast('Die Datei ist kein lesbares Backup. Es wurde nichts verändert.', true); } st.check(d);
      if (how === 'replace' && !await U.confirmBox('Alles ersetzen?', `Alle Einträge auf diesem Gerät werden durch das Backup vom ${new Date(d.exportedAt).toLocaleString('de-DE')} ersetzt. Vorher wird eine Sicherung angelegt.`, 'Ersetzen', true)) return;
      await restorePoint(true); const r = await st.importData(d, how === 'replace' ? 'replace' : 'merge'); theme(); toast(`Backup eingelesen: ${r.records} Einträge${r.files ? ` und ${r.files} Dateien` : ''} übernommen.`);
    },
    csv: async fd => { const f = fd.get('file'); if (!f || !f.size) return toast('Bitte zuerst eine CSV-Datei wählen.', true); await importCsv(await f.text()); }
  };
  document.addEventListener('submit', e => { const f = e.target, k = f.dataset.form; if (!k) return; e.preventDefault(); if (document.activeElement) document.activeElement.blur(); Promise.resolve(forms[k](new FormData(f), e.submitter && e.submitter.value, f)).then(queue, x => { console.error(x); toast(x.message, true); }); });

  function theme() { const t = S.settings().theme; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; try { localStorage.setItem('px-theme', t); } catch { /* nur Komfort */ } }
  Object.assign(acts, {
    calmode: b => { ui.cal = b.dataset.v; render(true); }, caldate: b => { ui.date = b.dataset.d; render(true); }, calday: b => { ui.cal = 'day'; ui.date = b.dataset.d; render(); },
    examsub: b => { ui.exam = b.dataset.v; render(true); }, arange: b => { ui.range = b.dataset.v; render(true); }, adate: b => { ui.adate = b.dataset.d; render(true); },
    theme: async b => { await st.patch('settings', 'settings', { theme: b.dataset.v }); theme(); }, backup: () => backup(false), backupfull: () => backup(true), csv: b => csv(b.dataset.v),
    spirit: async b => { const { d, slot } = b.dataset, r = S.spirit(d); if (d > S.today()) return; await st.patch('spirit:' + d, 'spirit', { date: d, [slot + 'Done']: !r[slot + 'Done'] }); },
    rmlink: async b => { const c = S.subj(b.dataset.s); await st.patch('subject:' + b.dataset.s, 'subject', { links: c.links.filter((_, i) => i !== +b.dataset.i) }); },
    restore: async b => { const f = await st.getFile(b.dataset.id); if (!await U.confirmBox('Sicherung wiederherstellen?', `Der Stand vom ${new Date(f.createdAt).toLocaleString('de-DE')} ersetzt deine jetzigen Einträge. Der jetzige Stand wird vorher gesichert.`, 'Wiederherstellen', true)) return; const d = JSON.parse(await f.blob.text()); await restorePoint(true); await st.importData(d, 'replace'); theme(); toast('Sicherung wiederhergestellt.'); },
    more: () => U.dialog('Mehr', `<div class="morel">${NAV.slice(4).map(([k, t, i]) => `<button type="button" data-do="go" data-to="${k}">${icon(i)}<span>${t}</span></button>`).join('')}</div>`)
  });
  document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });

  (async () => {
    try { await st.open(); } catch (e) { console.error(e); $('#main').innerHTML = `<div class="view"><section class="card"><h1>Speicher nicht verfügbar</h1><p>Der Browser erlaubt dieser Seite gerade keine dauerhafte Speicherung. Schließe andere Tabs dieser App, verlasse den privaten Modus und lade die Seite neu.</p><p class="muted">${esc(e.message)}</p></section></div>`; return; }
    st.onError = e => toast('Speichern ist fehlgeschlagen. Bitte sichere sofort ein Backup. (' + (e && e.message) + ')', true);
    theme(); PX.ensureDrafts(); render(); st.subscribe(silent => { if (!silent) queue(); }); addEventListener('hashchange', () => { flush(); if ($('#dlg').open) U.closeDialog(); render(); });
    restorePoint().catch(e => console.warn(e));
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) { const had = navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline-Modus nicht verfügbar', e)); navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Neue Version geladen. Sie erscheint beim nächsten Öffnen.'); }); }
  })();
})();
