/* Rechenschaftsbericht: sammelt gespeicherte Daten und zeichnet daraus ein A4-PDF. */
(function () {
  const PX = window.PX, S = PX.stats, nf = PX.charts.nf, NA = 'noch nicht erfasst';
  const C = { navy: '#0f1f3d', navy2: '#1b3157', cream: '#faf6ec', gold: '#b98a2f', goldL: '#d9b768', teal: '#1b7f7b', ink: '#1c2536', ink2: '#5d6779', line: '#ddd6c5', soll: '#d5cfbf', zebra: '#fbf8f1' };
  const WD = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const de = d => d ? d.split('-').reverse().join('.') : '', short = d => d.slice(8) + '.' + d.slice(5, 7) + '.';
  const hrs = m => nf(m / 60) + ' h';
  const loadScript = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)?.dataset.ok) return ok(); const s = document.createElement('script'); s.src = src; s.onload = () => { s.dataset.ok = 1; ok(); }; s.onerror = () => { s.remove(); no(new Error('Ein Baustein für das PDF konnte nicht geladen werden: ' + src)); }; document.head.append(s); });
  let libs, viewer;
  const loadLibs = () => libs = libs || Promise.all([loadScript('vendor/jspdf.umd.min.js'), loadScript('vendor/pdf-fonts.js')]).catch(e => { libs = null; throw e; });
  const loadViewer = () => viewer = viewer || loadScript('vendor/pdf.worker.min.js').then(() => loadScript('vendor/pdf.min.js')).catch(e => { viewer = null; throw e; });

  const FIELDS = [
    ['goals', 'Ziele dieses Zeitraums', 1], ['intro', 'Persönliche Einleitung: meine Woche und meine Verantwortung vor Gott', 1], ['review', 'Kurzer persönlicher Rückblick', 1],
    ['spirit', 'Mein geistlicher Rückblick', 4], ['achieved', 'Was habe ich erreicht?', 4], ['behind', 'Wo bin ich im Rückstand?', 4], ['growth', 'Wo sehe ich Wachstum?', 4], ['change', 'Was möchte ich ändern?', 4],
    ['goalsSpirit', 'Geistliche Ziele für die nächste Woche', 4], ['goalsStudy', 'Akademische Ziele für die nächste Woche', 4], ['steps', 'Konkrete nächste Schritte', 4], ['note', 'Persönliche Notiz an meinen Jüngermacher', 4]];

  function period(type, key) {
    if (type === 'day') return { type, key, from: key, to: key, label: `${WD[PX.weekday(key)]}, ${de(key)}`, badge: 'Tagesbericht', title: 'Daily Accountability Report' };
    if (type === 'total') return { type, key: 'gesamt', from: PX.START, to: PX.END, label: `${de(PX.START)} – ${de(PX.END)}`, badge: 'Gesamtbericht', title: 'Complete Accountability Report' };
    const w = S.weeks().find(x => x.key === key);
    return { type: 'week', key, from: w.from, to: w.to, week: w, label: `${de(w.from)} – ${de(w.to)}`, badge: `Kalenderwoche ${w.week}`, title: 'Weekly Accountability Report' };
  }
  const draftId = p => `draft:${p.type}:${p.key}`;
  function draft(p) {
    const d = PX.store.get(draftId(p)) || {}, out = { ...d };
    if (out.goals == null && p.type === 'week') {
      const i = S.weeks().findIndex(w => w.key === p.key), prev = i > 0 && PX.store.get(`draft:week:${S.weeks()[i - 1].key}`);
      if (prev) out.goals = [prev.goalsStudy, prev.goalsSpirit].filter(Boolean).join('\n');
    }
    if (out.intro == null) out.intro = `Mit diesem Bericht gebe ich Rechenschaft über mein Studium und meinen Wandel mit Gott (${p.label}). Alle Zahlen stammen aus meinen eigenen Einträgen. Was ich nicht erfasst habe, ist als solches gekennzeichnet.`;
    return out;
  }

  async function build(p, opts = {}) {
    await loadLibs();
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const F = { r: 'SansR', s: 'SansS', b: 'SansB', h: 'SerifS', i: 'SerifI' };
    for (const f of Object.values(F)) { doc.addFileToVFS(f + '.ttf', PX.pdfFonts[f]); doc.addFont(f + '.ttf', f, 'normal'); }
    // Zeichen ohne Schriftzeichen (z. B. Emojis) entfernen, damit keine leeren Kästchen entstehen
    const okc = c => c === 10 || PX.pdfRanges.some(([a, b]) => c >= a && c <= b);
    const clean = s => [...String(s == null ? '' : s).normalize('NFC').replace(/\r/g, '').replace(/\t/g, ' ').replace(/[\u2028\u2029]/g, '\n')].filter(c => okc(c.codePointAt(0))).join('');
    const W = 210, H = 297, M = 18, CW = W - 2 * M, BOT = H - 20;
    let y = 0, section = '';
    const font = (f, sz, col = C.ink) => { doc.setFont(F[f], 'normal'); doc.setFontSize(sz); doc.setTextColor(col); };
    const txt = (s, x, yy, o) => doc.text(clean(s), x, yy, o), tw = s => doc.getTextWidth(clean(s));
    const wrap = (s, w) => clean(s).split('\n').flatMap(l => l.trim() ? doc.splitTextToSize(l, w).flatMap(q => { if (tw(q) <= w + .2) return [q]; const r = []; let c = ''; for (const ch of q) { if (tw(c + ch) > w) { r.push(c); c = ch; } else c += ch; } return [...r, c]; }) : ['']);
    const rect = (x, yy, w, h, c, r) => { doc.setFillColor(c); r ? doc.roundedRect(x, yy, w, h, r, r, 'F') : doc.rect(x, yy, w, h, 'F'); };
    const rule = (x1, y1, x2, y2, c = C.line, w = .25) => { doc.setDrawColor(c); doc.setLineWidth(w); doc.line(x1, y1, x2, y2); };
    const newPage = () => { doc.addPage(); rect(0, 0, W, 13, C.navy); rect(0, 13, W, .7, C.gold); font('s', 8.5, '#ffffff'); txt('Project Excellence', M, 8.4); font('r', 8.5, '#d6dcea'); txt(`${p.badge} · ${p.label}`, W - M, 8.4, { align: 'right' }); y = 25; };
    const need = h => { if (y + h > BOT) { newPage(); if (section) { font('r', 9, C.ink2); txt(`${section} (Fortsetzung)`, M, y); y += 7; } } };
    const chapter = (t, sub) => { section = ''; newPage(); font('h', 21, C.navy); for (const l of wrap(t, CW)) { txt(l, M, y + 2); y += 8.5; } font('r', 10.5, C.ink2); for (const l of wrap(sub, CW)) { txt(l, M, y); y += 5; } y += 5; section = t; };
    const head = (t, min = 18) => { need(min + 9); y += 2; rect(M, y - 3.6, 1.1, 4.8, C.gold); font('b', 12, C.navy); txt(t, M + 3.6, y); y += 6.5; };
    const para = (t, o = {}) => { const e = !String(t || '').trim(); font(o.f || 'r', o.sz || 10.5, e ? C.ink2 : o.col || C.ink); const lh = (o.sz || 10.5) * .5; for (const l of wrap(e ? NA : t, o.w || CW)) { if (y + lh > BOT) { need(lh + 1); font(o.f || 'r', o.sz || 10.5, e ? C.ink2 : o.col || C.ink); } txt(l, o.x || M, y); y += lh; } y += o.gap == null ? 4.5 : o.gap; };
    const field = k => { head(FIELDS.find(f => f[0] === k)[1].replace('Ziele dieses Zeitraums', p.type === 'week' ? 'Ziele dieser Woche' : 'Ziele').replace('nächste Woche', p.type === 'week' ? 'nächste Woche' : 'nächste Zeit'), 6); para(D[k]); };

    /* Tabelle mit Zeilenumbruch, Kopf auf jeder Folgeseite */
    function table(cols, rows) {
      const sum = cols.reduce((s, c) => s + c.w, 0); cols = cols.map(c => ({ ...c, w: c.w / sum * CW }));
      const hd = () => { font('b', 8.8, '#ffffff'); const l = cols.map(c => wrap(c.t, c.w - 3.4)), h = Math.max(...l.map(a => a.length)) * 3.9 + 3.6; rect(M, y, CW, h, C.navy2); let x = M; font('b', 8.8, '#ffffff'); cols.forEach((c, i) => { l[i].forEach((q, j) => txt(q, c.r ? x + c.w - 1.7 : x + 1.7, y + 4.9 + j * 3.9, c.r ? { align: 'right' } : undefined)); x += c.w; }); y += h; };
      need(26); hd();
      rows.forEach((r, n) => {
        font('r', 9.5); let cells = cols.map((c, i) => wrap(r[i], c.w - 3.4)); const lh = 4.4;
        while (cells.some(c => c.length)) {
          const all = Math.max(...cells.map(c => c.length)); let fit = Math.floor((BOT - y - 3.4) / lh);
          if (fit < Math.min(all, 3)) { newPage(); hd(); fit = Math.floor((BOT - y - 3.4) / lh); }
          const now = Math.min(all, fit), h = now * lh + 3.2; if (n % 2) rect(M, y, CW, h, C.zebra);
          let x = M; cols.forEach((c, i) => { const v = r[i]; font(i ? 'r' : 's', 9.5, v === NA || v === '–' ? C.ink2 : C.ink); cells[i].slice(0, now).forEach((q, j) => txt(q, c.r ? x + c.w - 1.7 : x + 1.7, y + 4.8 + j * lh, c.r ? { align: 'right' } : undefined)); x += c.w; });
          y += h; rule(M, y, M + CW, y); cells = cells.map(c => c.slice(now));
        }
      }); y += 7;
    }
    const key = l => { let x = M; font('r', 9, C.ink2); l.forEach(([c, t]) => { rect(x, y - 2.6, 3, 3, c, .6); font('r', 9, C.ink2); txt(t, x + 4.4, y); x += tw(t) + 11; }); y += 5; };

    // ---------- Daten ----------
    const D = draft(p), T = S.target(p.from, p.to), A = S.actual(p.from, p.to), days = PX.range(p.from, p.to), set = S.settings(), now = S.today(), stand = p.to < now ? p.to : now;
    const studied = A.entries > 0;

    // ---------- Seite 1: Titelblatt ----------
    rect(0, 0, W, H, C.cream); rect(0, 0, W, 118, C.navy);
    doc.setDrawColor('#29436f'); doc.setLineWidth(.35); for (let i = 0; i < 7; i++) doc.circle(W + 4, -6, 34 + i * 13, 'S');
    doc.setDrawColor(C.gold); doc.setLineWidth(.6); doc.circle(W + 4, -6, 73, 'S');
    rect(0, 118, W, 1.2, C.gold);
    font('s', 10, C.goldL); txt('Project Excellence', M, 25);
    font('h', 29, '#ffffff'); wrap(p.title, 150).forEach((l, i) => txt(l, M, 44 + i * 12));
    const n0 = wrap(p.title, 150).length; font('i', 15, '#e9dfc6'); txt('Excellence in My Walk with God & My Studies', M, 46 + n0 * 12);
    font('b', 12.5, '#ffffff'); txt(set.fullName, M, 88); font('r', 11, '#d6dcea'); txt(`${p.badge}  |  ${p.label}  |  Project Excellence`, M, 95);
    const tag = opts.version ? (opts.version > 1 ? `Aktualisierte Version ${opts.version} vom ${de(now)}` : `Endgültige Version vom ${de(now)}`) : `Vorläufiger Entwurf, Stand ${de(now)}`;
    font('s', 9.5, C.navy); const tgw = tw(tag) + 8; rect(M, 101, tgw, 7.4, C.goldL, 3.7); font('s', 9.5, C.navy); txt(tag, M + 4, 106);
    const kp = [['Lernstunden', studied ? nf(A.min / 60) : '–', `von ${nf(T.min / 60)} geplant`, studied ? A.min / T.min : 0], ['Seiten', nf(A.pages, 0), `von ${nf(T.pages, 0)} geplant`, A.pages / T.pages], ['Klausuren', nf(A.ak, 0), `von ${T.ak} geplant`, A.ak / T.ak], ['Lernblöcke', nf(A.blocks, 0), `von ${T.blocks} geplant`, A.blocks / T.blocks]];
    const kw = (CW - 12) / 4; kp.forEach(([a, b, c, q], i) => { const x = M + i * (kw + 4); doc.setDrawColor(C.line); doc.setLineWidth(.3); doc.setFillColor('#ffffff'); doc.roundedRect(x, 126, kw, 33, 2.2, 2.2, 'FD');
      font('s', 9.5, C.ink2); txt(a, x + 4, 133.5); font('b', 21, C.navy); txt(b, x + 4, 144); font('r', 9, C.ink2); txt(b === '–' ? NA : c, x + 4, 150); rect(x + 4, 153.4, kw - 8, 1.8, '#ece6d6', .9); const v = Math.max(0, Math.min(1, q || 0)) * (kw - 8); if (v > 1.8) rect(x + 4, 153.4, v, 1.8, C.teal, .9); });
    y = 169; section = 'Wochenbilanz'; if (p.type !== 'week') section = 'Bilanz';
    head(FIELDS[1][1].split(':')[0], 6); para(D.intro, { f: 'i', sz: 11.5 }); field('goals'); field('review');

    // ---------- Seite 2: Studium ----------
    chapter('Mein Studium und meine akademische Entwicklung', 'Soll ist der ursprüngliche Masterplan. Ist sind ausschließlich meine eigenen Einträge.');
    const subjOf = d => { const s = new Set(PX.TASKS.filter(t => S.seconds(t.id, d) > 0 || S.pages(t.id, d) > 0 || (S.taskRec(t.id).done && S.taskRec(t.id).doneDate === d)).map(t => t.subject || S.taskRec(t.id).subject).filter(Boolean)); return [...s].join(', '); };
    if (p.type !== 'total') {
      head(p.type === 'day' ? 'Der Tag im Überblick' : 'Die Woche Tag für Tag', 40);
      table([{ t: 'Tag', w: 20 }, { t: 'Soll', w: 13, r: 1 }, { t: 'Ist', w: 30, r: 1 }, { t: 'Seiten Soll', w: 14, r: 1 }, { t: 'Seiten Ist', w: 30, r: 1 }, { t: 'Bearbeitete Fächer', w: 32 }, { t: 'Hinweis', w: 35 }], days.map(d => {
        const t = S.target(d, d), a = S.actual(d, d), ex = PX.examOn(d), r = S.dayRec(d), mv = S.movedAway(d).length, fut = d > now;
        const hint = [ex && `Echte Prüfung ${ex.id}, ${ex.time} Uhr`, (r.commitments || []).map(c => c.title).filter(Boolean).join(', '), r.hours != null && r.hours !== '' && `verfügbar ${nf(+r.hours)} h`, mv && `${mv} verschoben`].filter(Boolean).join('; ');
        return [`${WD[PX.weekday(d)].slice(0, 2)}, ${short(d)}`, hrs(t.min), a.entries ? hrs(a.min) : fut ? '–' : NA, nf(t.pages, 0), a.pages || a.blocks || a.entries ? nf(a.pages, 0) : fut ? '–' : NA, subjOf(d) || '–', hint || '–']; }));
    } else {
      head('Woche für Woche', 40);
      table([{ t: 'Kalenderwoche', w: 22 }, { t: 'Soll', w: 14, r: 1 }, { t: 'Ist', w: 22, r: 1 }, { t: 'Seiten Soll', w: 16, r: 1 }, { t: 'Seiten Ist', w: 16, r: 1 }, { t: 'AK Soll', w: 14, r: 1 }, { t: 'AK Ist', w: 14, r: 1 }], S.weeks().map(w => { const t = S.target(w.from, w.to), a = S.actual(w.from, w.to), f = w.from > now; return [`KW ${w.week}, ab ${short(w.from)}`, hrs(t.min), a.entries ? hrs(a.min) : f ? '–' : NA, nf(t.pages, 0), f ? '–' : nf(a.pages, 0), String(t.ak), f ? '–' : String(a.ak)]; }));
    }
    head('Gesamtfortschritt je Fach', 60); font('r', 9, C.ink2); txt(`Stand ${de(now)}. Je Durchgang 200 Seiten, je Fach 10 Probeklausuren (AK).`, M, y); y += 5;
    const gx = [0, 24, 61, 98, 135], gw = 33; font('b', 9, C.ink2); ['Fach', 'D1', 'D2', 'D3', 'AK'].forEach((t, i) => txt(t, M + gx[i], y)); y += 3; rule(M, y, M + CW, y); y += 5.4;
    PX.SUBJECTS.forEach(s => { rect(M, y - 3, 3, 3.6, s.light, .7); font('b', 10.5, C.ink); txt(s.id, M + 5, y); [1, 2, 3, 4].forEach(k => { const v = k < 4 ? S.passPages(s.id, k) : S.akDone(s.id), m = k < 4 ? 200 : 10, x = M + gx[k]; rect(x, y - 2.3, 17, 2.4, '#ece6d6', 1.2); if (v / m * 17 > 1.6) rect(x, y - 2.3, v / m * 17, 2.4, s.light, 1.2); font('r', 9.2, C.ink); txt(`${v}/${m}`, x + 19, y); }); y += 6.6; }); y += 4;

    head('Lernzeit je Fach', 76);
    if (studied) {
      key([[C.soll, 'Soll'], [C.teal, 'Ist']]); const rows = PX.SUBJECTS.map(s => ({ s, a: S.actual(p.from, p.to, s.id).min / 60, t: S.target(p.from, p.to, s.id).min / 60 })), mx = Math.max(1, ...rows.flatMap(r => [r.a, r.t])), bw = CW - 46;
      y += 1; rows.forEach(({ s, a, t }) => { font('b', 9.8, C.ink); txt(s.id, M, y + 3.6); if (t) rect(M + 14, y, t / mx * bw, 3, C.soll, .8); if (a) rect(M + 14, y + 3.4, Math.max(.6, a / mx * bw), 3, C.teal, .3); font('r', 9, C.ink); txt(`${nf(a)} h von ${nf(t)} h`, M + CW, y + 4.6, { align: 'right' }); y += 9; });
      const sum = rows.reduce((n, r) => n + r.a, 0), rest = A.min / 60 - sum; if (rest > .05) { font('r', 9, C.ink2); txt(`Zusätzlich ${nf(rest)} h Pufferzeit ohne Fachzuordnung.`, M, y + 2); y += 5; } y += 5;
    } else para('');
    const ex = PX.SUBJECTS.filter(s => s.exam > stand || (s.exam === stand && stand === now));
    head('Anstehende echte Prüfungen', 30);
    if (ex.length) table([{ t: 'Prüfung', w: 50 }, { t: 'Termin', w: 34 }, { t: 'Noch', w: 18, r: 1 }, { t: 'Freie Lernzeit bis dahin', w: 26, r: 1 }, { t: 'Offen im Fach', w: 28, r: 1 }], ex.map(s => { const r = S.remaining(s.id, stand); return [`${s.id} ${s.name}`, `${de(s.exam)}, ${s.time}`, `${r.days} T.`, hrs(r.freeMin), hrs(r.openMin)]; }));
    else para('Alle sieben Prüfungen liegen hinter mir.');

    // ---------- Seite 3: Klausuren ----------
    chapter('Klausurleistung, Stärken und Schwächen', 'Nur tatsächlich geschriebene Probeklausuren. Punkte und Bewertungen wurden von mir eingetragen.');
    const errs = PX.store.all('error'), res = S.akResults().map(r => ({ ...r, date: r.date || S.taskRec(r.task.id).doneDate })), inP = res.filter(r => r.done && r.date >= p.from && r.date <= p.to).sort((a, b) => a.date < b.date ? -1 : 1);
    head('Geschriebene Klausuren', 24);
    if (inP.length) table([{ t: 'Klausur', w: 18 }, { t: 'Art', w: 20 }, { t: 'Datum', w: 14 }, { t: 'Punkte', w: 27 }, { t: 'Dauer', w: 15 }, { t: 'Fehler', w: 38 }, { t: 'Verbesserung', w: 42 }], inP.map(r => { const pc = S.pct(r), g = S.grade(r.task.subject, pc), n = errs.filter(e => e.ak === r.task.id && !e.deleted).length; return [r.task.title, r.kind === 'echt' ? 'Altklausur' : r.kind === 'ki' ? 'KI-Probe' : NA, short(r.date), pc == null ? NA : `${nf(r.points)}/${nf(+r.max)} (${nf(pc, 0)} %)${g ? `, Note ${g}` : ''}`, r.minutes ? `${r.minutes} min` : NA, [(r.errorKinds || []).join(', '), n && `${n} in der Fehlerliste`].filter(Boolean).join('; ') || NA, r.improve || NA]; }));
    else para('In diesem Zeitraum wurde keine Probeklausur eingetragen.', { col: C.ink2 });
    const tr = PX.SUBJECTS.map(s => ({ s, l: res.filter(r => r.task.subject === s.id && S.pct(r) != null && (!r.date || r.date <= p.to)).sort((a, b) => a.task.n - b.task.n) })).filter(x => x.l.length >= 2);
    head('Entwicklung der Ergebnisse', tr.length ? 52 : 6);
    if (tr.length) { const cw = (CW - 10) / 2, ch = 30; tr.forEach((g, i) => { if (i % 2 === 0) need(ch + 16); const x0 = M + (i % 2) * (cw + 10), y0 = y; font('b', 10, C.ink); txt(`${g.s.id}, Punkte in Prozent`, x0, y0 + 1); const px = x0 + 9, pw = cw - 20, py = y0 + 5, X = n => px + (n - 1) / 9 * pw, Y = v => py + ch * (1 - Math.min(100, v) / 100);
        [0, 50, 100].forEach(v => { rule(px, Y(v), px + pw, Y(v), '#e6e0d0', .2); font('r', 8, C.ink2); txt(String(v), px - 1.6, Y(v) + 1, { align: 'right' }); }); [1, 5, 10].forEach(n => { font('r', 8, C.ink2); txt(`AK${n}`, X(n), py + ch + 4.4, { align: 'center' }); });
        doc.setDrawColor(g.s.light); doc.setLineWidth(.6); g.l.forEach((r, j) => { if (j) doc.line(X(g.l[j - 1].task.n), Y(S.pct(g.l[j - 1])), X(r.task.n), Y(S.pct(r))); }); g.l.forEach(r => { doc.setFillColor(g.s.light); doc.setDrawColor('#ffffff'); doc.setLineWidth(.5); doc.circle(X(r.task.n), Y(S.pct(r)), 1.4, 'FD'); });
        const e = g.l[g.l.length - 1]; font('b', 9, C.ink); txt(`${nf(S.pct(e), 0)} %`, X(e.task.n) + 2.4, Y(S.pct(e)) + 1); if (i % 2 || i === tr.length - 1) y += ch + 16; }); }
    else para('Für eine Entwicklung sind mindestens zwei bewertete Klausuren in einem Fach nötig.', { col: C.ink2 });
    const tp = S.topics(); head('Stärken und Schwächen nach Themen', 12);
    if (tp.all.length) { const f = t => `${t.subject} ${t.name}${t.pct != null ? ` (${nf(t.pct, 0)} %)` : ''}${t.errors ? `, ${t.errors} offene Fehler` : ''}`; para('Stark: ' + (tp.strong.slice(0, 6).map(f).join('; ') || NA), { gap: 1.5 }); para('Daran arbeite ich: ' + (tp.weak.slice(0, 8).map(f).join('; ') || NA)); } else para('');
    head('Noch offene Probeklausuren', 12); para(PX.SUBJECTS.map(s => { const o = PX.TASKS.filter(t => t.type === 'ak' && t.subject === s.id && !S.taskRec(t.id).done).map(t => t.n); return `${s.id}: ${o.length ? `${o.length} offen (AK ${o.length === 10 ? '1–10' : o.join(', ')})` : 'alle 10 geschrieben'}`; }).join('\n'));
    const oe = S.errors({ open: true }); head('Fehler, die ich wiederholen muss', 12);
    if (oe.length) { table([{ t: 'Fach', w: 14 }, { t: 'Aufgabe oder Fehler', w: 80 }, { t: 'Thema', w: 36 }, { t: 'Wiederholung', w: 34 }], oe.slice(0, 15).map(e => [e.subject, e.text || NA, e.topic || '–', e.state.isDue ? 'jetzt fällig' : `ab ${short(S.iso(new Date(e.state.due)))}`])); if (oe.length > 15) { y -= 3; para(`Weitere ${oe.length - 15} offene Fehler stehen in der App.`, { col: C.ink2 }); } } else para(errs.length ? 'Alle eingetragenen Fehler sind wiederholt.' : '');

    // ---------- Seite 4: Wandel mit Gott ----------
    chapter('Mein Wandel mit Gott und persönliche Bilanz', 'Meine eigene Reflexion. Die Einzelheiten stehen in meinem separaten Rechenschaftsdokument.');
    const sp = days.map(d => S.spirit(d)), cnt = k => sp.filter(x => x[k]).length, mins = k => sp.reduce((n, x) => n + x[k], 0), any = sp.some(x => x.morningDone || x.eveningDone || x.morningMin || x.eveningMin);
    head('Meine Zeiten mit Gott', 12);
    para(any ? `Tägliche dynamische Begegnung mit Gott: an ${cnt('morningDone')} von ${days.length} ${days.length === 1 ? 'Tag' : 'Tagen'} abgehakt, ${mins('morningMin') ? hrs(mins('morningMin')) + ' erfasst' : 'Dauer ' + NA}.\nGebet für die Seelen und Gebet für mich selbst: an ${cnt('eveningDone')} von ${days.length} ${days.length === 1 ? 'Tag' : 'Tagen'} abgehakt, ${mins('eveningMin') ? hrs(mins('eveningMin')) + ' erfasst' : 'Dauer ' + NA}.` : '');
    ['spirit', 'achieved', 'behind', 'growth', 'change', 'goalsSpirit', 'goalsStudy', 'steps', 'note'].forEach(field);

    const N = doc.getNumberOfPages();
    for (let i = 1; i <= N; i++) { doc.setPage(i); rule(M, H - 14, W - M, H - 14, C.line); font('r', 8.8, C.ink2); txt(`${set.fullName} · Project Excellence`, M, H - 9); txt(`Seite ${i} von ${N}`, W - M, H - 9, { align: 'right' }); }
    doc.setProperties({ title: `${p.title} – ${p.badge}`, author: set.fullName, subject: 'Excellence in My Walk with God & My Studies' });
    const name = `Project-Excellence_${p.type === 'week' ? 'KW' + String(p.week.week).padStart(2, '0') + '-' + p.week.year : p.type === 'day' ? p.key : 'Gesamt'}${opts.version ? (opts.version > 1 ? '_v' + opts.version : '') : '_Entwurf'}.pdf`;
    return { blob: doc.output('blob'), name, pages: N, period: p };
  }

  /* Vorschau als Bild je Seite: funktioniert auch auf Handys, die PDFs nicht einbetten können */
  let run = 0;
  async function preview(blob, el) {
    const me = ++run; await loadViewer();
    const pdf = await window.pdfjsLib.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false }).promise; if (me !== run) return;
    el.innerHTML = ''; const w = Math.min(el.clientWidth || 340, 820), dpr = Math.min(2, window.devicePixelRatio || 1);
    for (let i = 1; i <= pdf.numPages; i++) {
      const pg = await pdf.getPage(i), v = pg.getViewport({ scale: w / pg.getViewport({ scale: 1 }).width * Math.max(dpr, 1.5) }), c = document.createElement('canvas');
      c.width = v.width; c.height = v.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Seite ${i} von ${pdf.numPages}`); await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; if (me !== run) return; el.append(c);
    }
    pdf.destroy();
  }
  PX.report = { FIELDS, period, draft, draftId, build, preview, de, short, WD, hrs, NA };
})();
