/* Grundgerüst: Symbole, Bausteine, Dialog, Hinweise, Timer, Dateien */
(function () {
  const PX = window.PX, S = PX.stats, st = PX.store, esc = PX.charts.esc, nf = PX.charts.nf, R = PX.report;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const P = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>', paper: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    chart: '<path d="M4 20V4M4 20h16M9 16v-5M14 16V7M19 16v-3"/>', flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2C5.500 10.500 10 8.500 10.500 3c4 2 8 6.500 8 11.600 0 3.800-2.600 6.400-6.500 6.400z"/><path d="M12 21c-1.700 0-2.800-1.200-2.800-2.900 0-2 1.900-2.900 2.500-4.900 1.800 1 3.100 2.900 3.100 4.900S13.700 21 12 21z"/>',
    report: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.500M12 18.500V21M4.200 7.500l2.200 1.300M17.600 15.200l2.200 1.300M4.200 16.500l2.200-1.300M17.600 8.800l2.200-1.300"/>',
    more: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>', play: '<path d="M7 4.500v15l12-7.500z"/>', pause: '<path d="M8 5v14M16 5v14"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', share: '<circle cx="18" cy="5" r="2.500"/><circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="19" r="2.500"/><path d="M8.200 10.800l7.600-4.500M8.200 13.200l7.600 4.500"/>',
    down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', move: '<path d="M4 12h15M13 6l6 6-6 6"/>', file: '<path d="M20 11.500l-8 8a5 5 0 0 1-7-7l8.500-8.500a3.300 3.300 0 0 1 4.700 4.700L9.700 17a1.700 1.700 0 0 1-2.400-2.400L15 7"/>', flag: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>' };
  const icon = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

  const hm = min => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`; };
  const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = String(Math.floor(s / 60) % 60).padStart(2, '0'), q = String(s % 60).padStart(2, '0'); return h ? `${h}:${m}:${q}` : `${m}:${q}`; };
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const long = d => `${R.WD[PX.weekday(d)]}, ${+d.slice(8)}. ${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const tag = sid => sid ? `<span class="tag" style="--c:var(--${sid})">${sid}</span>` : '';
  const dot = sid => `<span class="tag dot" style="--c:var(--${sid || 'puffer'})"></span>`;
  const pill = s => `<span class="pill p-${s}">${S.STATUS[s]}</span>`;
  const bar = (v, max, c = 'var(--ist)', label = '') => `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${v}" aria-label="${esc(label)}"><i style="width:${max ? Math.min(100, v / max * 100) : 0}%;background:${c}"></i></div>`;
  const btn = (act, label, o = {}) => `<button type="${o.type || 'button'}" class="btn ${o.c || ''}" ${act ? `data-do="${act}"` : ''} ${o.a || ''}>${o.i ? icon(o.i) : ''}${label ? `<span>${label}</span>` : ''}</button>`;
  const tick = (t, on) => `<button type="button" class="tick ${on ? 'on' : ''}" data-do="tick" data-id="${t.id}" role="checkbox" aria-checked="${!!on}" aria-label="${esc(t.title)} ${on ? 'ist abgeschlossen' : 'abschließen'}">${icon('check')}</button>`;
  const lbl = (label, input, hint = '') => `<label class="f"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ''}</label>`;
  const area = (name, v, ph = '', rows = 3, extra = '') => `<textarea name="${name}" rows="${rows}" placeholder="${esc(ph)}" ${extra}>${esc(v || '')}</textarea>`;

  let tt; function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = '', bad ? 7000 : 3800); }

  /* Ein Dialog für alles; onSubmit erhält die Formulardaten */
  let sub = null, onClose = null;
  function dialog(title, body, foot, submit, close) {
    const d = $('#dlg'), prev = onClose; onClose = null; if (d.open) d.close(); if (prev) prev(); sub = submit; onClose = close || null;
    d.innerHTML = `<form method="dialog" novalidate><header><h2 id="dlg-title">${title}</h2><button type="button" class="btn icon" data-do="close" aria-label="Schließen">${icon('x')}</button></header><div class="dbody">${body}</div><footer>${foot || ''}</footer></form>`;
    d.showModal(); $('.dbody', d).scrollTop = 0; return d;
  }
  const closeDialog = () => $('#dlg').open && $('#dlg').close();
  $('#dlg').addEventListener('close', () => { if ($('#dlg').open) return; /* schon durch einen neuen Dialog ersetzt */ const f = onClose; onClose = null; if (f) f(); });
  $('#dlg').addEventListener('submit', e => { e.preventDefault(); if (sub) sub(new FormData(e.target), e.submitter && e.submitter.value, e.target); });
  const confirmBox = (title, text, yes, danger) => new Promise(ok => { let a = false; dialog(title, `<p>${text}</p>`, btn('close', 'Abbrechen') + btn('', yes, { type: 'submit', c: danger ? 'danger' : 'primary' }), () => { a = true; closeDialog(); }, () => ok(a)); });

  // ---------- Timer ----------
  let warned = {};
  const running = () => { const t = S.timer(); return t ? (Date.now() - Date.parse(t.start)) / 1000 : 0; };
  const timerTitle = t => t.kind === 'spirit' ? (t.taskId === 'spirit:morning' ? 'Begegnung mit Gott' : 'Abendgebet') : (PX.taskById[t.taskId] || {}).title || 'Lernblock';
  async function pauseTimer() {
    const t = S.timer(); if (!t) return;
    let sec = running();
    if (sec > 3.5 * 3600) {
      const v = await new Promise(ok => { let r = null; dialog('Der Timer lief sehr lange', `<p>${esc(timerTitle(t))} läuft seit ${hm(sec / 60)}. Wie viele Minuten davon hast du wirklich genutzt?</p>${lbl('Minuten', '<input name="m" type="number" inputmode="numeric" min="0" max="1440" required autofocus>')}`, btn('', 'Übernehmen', { type: 'submit', c: 'primary' }), fd => { const n = +fd.get('m'); if (fd.get('m') === '' || !(n >= 0) || n * 60 > sec) return toast('Bitte eine Zahl bis höchstens ' + Math.floor(sec / 60) + ' eingeben.', true); r = n; closeDialog(); }, () => ok(r)); });
      if (v == null) return false; sec = v * 60;
    }
    if (!S.timer() || S.timer().start !== t.start) return;
    if (sec >= 1) st.put({ id: 'session:' + st.uid(), type: 'session', taskId: t.taskId, subject: t.subject || null, kind: t.kind, date: S.iso(new Date(t.start)), start: t.start, sec: Math.round(sec), src: 'timer' }, true);
    await st.del('timer');
  }
  async function startTimer(taskId, kind = 'study') {
    if (S.timer() && S.timer().taskId === taskId) return;
    if (await pauseTimer() === false) return;
    const t = PX.taskById[taskId]; beep(0);
    st.put({ id: 'timer', type: 'timer', taskId, kind, subject: t ? t.subject || S.taskRec(taskId).subject || null : null, start: new Date().toISOString() });
  }
  let ac; function beep(vol = .25) {
    if (!S.settings().sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); if (!vol) return; [0, .35, .7].forEach(d => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(vol, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d + .3); o.connect(g).connect(ac.destination); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + .3); }); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* Ton ist optional */ }
  }
  function timerInfo() {
    const t = S.timer(); if (!t) return null;
    const task = PX.taskById[t.taskId], sum = (t.kind === 'spirit' ? S.seconds(t.taskId, S.iso(new Date(t.start))) : S.seconds(t.taskId)) + running(), marks = [];
    let goal = t.taskId === 'spirit:morning' ? 90 : t.taskId === 'spirit:evening' ? 60 : task ? S.planned(task) : 120, note = `von ${hm(goal)}`;
    if (task && task.type === 'ak') { const ex = +S.subj(task.subject).examMin || 90; marks.push([ex, 'Schreibzeit vorbei. Jetzt korrigieren.']); note = sum < ex * 60 ? `Schreibzeit: noch ${clock(ex * 60 - sum)}` : 'Korrektur'; }
    marks.push([goal, 'Die geplante Zeit ist erreicht.']);
    return { t, sum, goal, note, marks };
  }
  function paintTimer() {
    const b = $('#timerbar'), i = timerInfo(); document.body.classList.toggle('timing', !!i);
    if (!i) { b.hidden = true; b.dataset.k = ''; return; }
    if (b.dataset.k !== i.t.start) { b.dataset.k = i.t.start; b.hidden = false; b.innerHTML = `<button type="button" class="tb-main" data-do="${i.t.kind === 'spirit' ? 'go' : 'open'}" data-id="${esc(i.t.taskId)}" data-to="glaube"><b>${esc(timerTitle(i.t))}</b><span class="tb-note"></span></button><span class="tb-time" role="timer"></span>${btn('pause', 'Pause', { i: 'pause', c: 'gold' })}`; warned = {}; i.marks.forEach(([m]) => { if (i.sum > m * 60) warned[m] = 1; }); }
    $('.tb-time', b).textContent = clock(i.sum); $('.tb-note', b).textContent = i.note;
    i.marks.forEach(([m, msg]) => { if (i.sum >= m * 60 && !warned[m]) { warned[m] = 1; beep(); toast(msg); } });
    $$('[data-live]').forEach(e => { if (e.dataset.live === i.t.taskId) e.textContent = clock(i.sum); });
  }
  setInterval(paintTimer, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) paintTimer(); });

  // ---------- Dateien ----------
  const SAFE = /^(application\/pdf|image\/(png|jpe?g|gif|webp|bmp)|text\/plain)$/;
  function download(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  async function openFile(id) {
    const w = window.open('', '_blank'), f = await st.getFile(id);
    if (!f) { if (w) w.close(); return toast('Diese Datei ist auf diesem Gerät nicht gespeichert. Sie steckt nur in Backups „mit Dateien“.', true); }
    if (w && SAFE.test(f.type)) { w.opener = null; const u = URL.createObjectURL(f.blob); w.location = u; setTimeout(() => URL.revokeObjectURL(u), 6e5); } else { if (w) w.close(); download(f.blob, f.name); }
  }
  async function saveFiles(list, kind) {
    const r = [];
    for (const f of list) if (f && f.size) { if (f.size > 60 * 1048576) { toast(`${f.name} ist größer als 60 MB und wurde nicht gespeichert. Hinterlege dafür einen Link.`, true); continue; } const id = st.uid(); await st.putFile({ id, name: f.name, type: f.type || 'application/octet-stream', kind, createdAt: new Date().toISOString(), blob: f }); r.push({ id, name: f.name }); }
    return r;
  }
  const safeUrl = u => { u = String(u || '').trim(); if (!u) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
  async function shareFile(blob, name, title) {
    const f = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title }); return; }
      catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError') return toast('Der Bericht ist bereit. Tippe noch einmal auf „Teilen“.'); }
    }
    download(blob, name); toast('Dieses Gerät kann die Datei nicht direkt teilen. Das PDF wurde heruntergeladen, du kannst es in WhatsApp anhängen.');
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); toast('In die Zwischenablage kopiert.'); } catch { dialog('Text kopieren', area('t', text, '', 16, 'readonly'), btn('close', 'Fertig', { c: 'primary' })); $('#dlg textarea').select(); } }

  const acts = {};
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; const f = acts[b.dataset.do]; if (f) Promise.resolve(f(b, e)).catch(x => { console.error(x); toast(x.message || 'Das hat nicht geklappt.', true); }); });
  Object.assign(acts, { close: closeDialog, pause: pauseTimer, start: b => startTimer(b.dataset.id, b.dataset.kind || 'study'), go: b => { closeDialog(); location.hash = b.dataset.to; }, file: b => openFile(b.dataset.id) });

  PX.ui = { $, $$, esc, nf, icon, hm, clock, long, MON, tag, dot, pill, bar, btn, tick, lbl, area, toast, dialog, closeDialog, confirmBox, startTimer, pauseTimer, paintTimer, running, download, openFile, saveFiles, safeUrl, shareFile, copy, acts, beep };
})();
