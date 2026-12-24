/* Eingabe-Dialoge: Lernblock, Probeklausur, Verschieben, Verfügbarkeit, Rückstand, Fehler */
(function () {
  const PX = window.PX, S = PX.stats, st = PX.store, U = PX.ui, { $, $$, esc, nf, icon, hm, tag, dot, pill, btn, lbl, area, toast, dialog, closeDialog, acts } = U, R = PX.report;
  const KINDS = ['Verständnis', 'Rechenfehler', 'Formel', 'Flüchtigkeit', 'Zeitmangel', 'Aufgabe falsch gelesen', 'Code / Syntax', 'Wissenslücke'];
  const num = v => v === '' || v == null ? null : Number(String(v).replace(',', '.'));

  const dec = v => String(v ?? '').replace('.', ',');
  const topicRow = (t = {}) => `<div class="row3"><input name="tn" aria-label="Thema" placeholder="Thema" value="${esc(t.name || '')}"><input name="tp" aria-label="Punkte" inputmode="decimal" placeholder="Punkte" value="${dec(t.pts)}"><input name="tm" aria-label="von" inputmode="decimal" placeholder="von" value="${dec(t.max)}"></div>`;
  const fileList = (ids, own) => (ids || []).map(f => `<div class="fileline">${btn('file', esc(f.name), { i: 'file', c: 'link', a: `data-id="${f.id}"` })}${btn('rmfile', '', { i: 'trash', c: 'icon', a: `data-id="${f.id}" data-own="${own}" aria-label="${esc(f.name)} entfernen"` })}</div>`).join('');

  function openTask(id, completing) {
    const t = PX.taskById[id], r = S.taskRec(id), today = S.today(), eff = S.effDate(t), ak = t.type === 'ak', x = S.examRec(id) || {}, sset = ak && S.subj(t.subject);
    const pg = S.pages(id), date = r.done ? r.doneDate : today, m0 = d => { const s = S.seconds(id, d); return s >= 30 ? Math.round(s / 60) : ''; };
    const live = S.timer() && S.timer().taskId === id;
    const body = `<div class="meta">${tag(t.subject)}${pill(S.status(t))}<span>${R.WD[PX.weekday(eff)]}, ${R.de(eff)} · geplant ${hm(S.planned(t))}</span></div><p class="lead">${esc(t.detail)}</p>
      ${t.type === 'buffer' ? lbl('Fach für diesen Puffer', `<select name="subject"><option value="">Kein bestimmtes Fach</option>${PX.SUBJECTS.map(s => `<option ${r.subject === s.id ? 'selected' : ''}>${s.id}</option>`).join('')}</select>`) : ''}
      ${r.done ? '' : `<div class="dtimer">${live ? `<b class="big" data-live="${id}">…</b>${btn('pausedlg', 'Pause', { i: 'pause', a: `data-id="${id}"` })}` : `<span>${S.seconds(id) >= 30 ? 'Bisher ' + hm(S.seconds(id) / 60) : 'Noch keine Zeit erfasst'}</span>${btn('startdlg', S.seconds(id) >= 30 ? 'Weiter' : 'Timer starten', { i: 'play', a: `data-id="${id}"` })}`}</div>`}
      <fieldset><legend>Tatsächlich geleistet</legend><div class="grid2">${lbl('An welchem Tag?', `<input type="date" name="date" value="${date}" max="${today}" required>`, eff < today && !r.done ? `<button type="button" class="linkbtn" data-do="setdate" data-d="${eff}">Geplanter Tag (${R.short(eff)})</button>` : '')}
      ${lbl('Lernzeit an diesem Tag, in Minuten', `<input type="number" inputmode="numeric" name="min" min="0" max="960" value="${m0(date)}" placeholder="noch nicht erfasst">`, ak ? 'Schreiben und Korrektur zusammen' : '')}</div>
      ${t.pages ? lbl(`Bearbeitete Seiten insgesamt (S. ${t.from}–${t.to})`, `<div class="pages"><input type="range" min="0" max="40" value="${completing ? 40 : pg}" aria-label="Seiten" data-sync="pages"><input type="number" inputmode="numeric" name="pages" min="0" max="40" value="${completing ? 40 : pg}"><span>von 40</span></div>`) : ''}</fieldset>
      ${ak ? `<fieldset><legend>Ergebnis</legend><div class="seg" role="radiogroup" aria-label="Art der Klausur">${[['echt', 'Echte Altklausur'], ['ki', 'KI-Probeklausur']].map(([v, l]) => `<label><input type="radio" name="kind" value="${v}" ${x.kind === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <div class="grid3">${lbl('Punkte', `<input name="points" inputmode="decimal" value="${dec(x.points)}">`)}${lbl('Gesamtpunkte', `<input name="max" inputmode="decimal" value="${dec(x.max)}">`)}${lbl('Schreibdauer (min)', `<input name="exmin" type="number" inputmode="numeric" min="0" value="${esc(x.minutes ?? '')}">`, `vorgesehen: ${sset.examMin}`)}</div>
        <div class="f"><span>Fehlerarten</span><div class="chips">${KINDS.map(k => `<label class="chip"><input type="checkbox" name="ek" value="${k}" ${(x.errorKinds || []).includes(k) ? 'checked' : ''}><span>${k}</span></label>`).join('')}</div></div>
        <div class="f"><span>Themen mit Punkten</span><div id="topics">${[...(x.topics || []), {}, {}].slice(0, Math.max(3, (x.topics || []).length + 1)).map(topicRow).join('')}</div>${btn('addtopic', 'Thema', { i: 'plus', c: 'small' })}</div>
        ${lbl('Neue Fehler für die Fehlerliste', area('errs', '', 'Zeiger: Nullprüfung vergessen', 3), 'Eine Zeile je Fehler. Vor dem Doppelpunkt steht das Thema. Wiederholung nach 24 und 72 Stunden.')}
        ${lbl('Was mache ich beim nächsten Mal besser?', area('improve', x.improve, '', 2))}</fieldset>
        <fieldset><legend>Prüfungsdatei</legend>${fileList(x.files, 'ak:' + id)}${x.link ? `<p><a href="${esc(U.safeUrl(x.link))}" target="_blank" rel="noopener noreferrer">Hinterlegten Link öffnen</a></p>` : ''}<div class="grid2">${lbl('Datei hinzufügen', '<input type="file" name="files" multiple>')}${lbl('oder Link', `<input name="link" inputmode="url" value="${esc(x.link || '')}">`)}</div>${btn('prompt', 'KI-Auftrag für diese Klausur kopieren', { i: 'copy', c: 'small', a: `data-id="${id}"` })}</fieldset>` : ''}
      ${lbl('Notiz', area('note', r.note, '', 2))}${lbl('Offene Fragen', area('questions', r.questions, 'Was muss ich noch klären?', 2))}
      ${(r.moves || []).length ? `<p class="muted">Verlauf: ${r.moves.map(m => `${R.short(m.from)} → ${R.short(m.to)}`).join(', ')}. Ursprünglich ${R.short(t.date)}</p>` : ''}`;
    dialog(completing ? `${esc(t.title)} abschließen` : esc(t.title), body,
      (r.done ? btn('reopen', 'Wieder öffnen', { a: `data-id="${id}"` }) : btn('movedlg', 'Verschieben', { i: 'move', a: `data-id="${id}"` })) + `<span class="sp"></span>` + btn('', 'Speichern', { type: 'submit', a: 'value="save"', c: completing ? '' : r.done ? 'primary' : '' }) + (r.done ? '' : btn('', 'Abschließen', { type: 'submit', a: 'value="done"', c: 'primary', i: 'check' })),
      (fd, how) => saveTask(t, fd, how).catch(e => toast(e.message, true)));
    const f = $('#dlg form'); f.date.addEventListener('change', () => { f.min.value = m0(f.date.value); });
    U.paintTimer();
  }

  async function saveTask(t, fd, how) {
    const id = t.id, today = S.today(), date = fd.get('date'), min = num(fd.get('min')), was = S.taskRec(id), files = fd.getAll('files');
    if (!date || date > today) return toast('Bitte einen Tag wählen, der nicht in der Zukunft liegt.', true);
    if (min != null && !(min >= 0 && min <= 960)) return toast('Die Lernzeit muss zwischen 0 und 960 Minuten liegen.', true);
    const pg = t.pages ? num(fd.get('pages')) || 0 : null; if (pg != null && !(pg >= 0 && pg <= t.pages)) return toast('Es sind 0 bis 40 Seiten möglich.', true);
    let ex;
    if (t.type === 'ak') {
      const pts = num(fd.get('points')), max = num(fd.get('max')), em = num(fd.get('exmin'));
      if ([pts, max, em].some(v => v != null && !(v >= 0))) return toast('Punkte und Dauer müssen Zahlen ab 0 sein.', true);
      if (pts != null && !(max > 0)) return toast('Bitte auch die Gesamtpunkte eintragen.', true);
      const tn = fd.getAll('tn'), tp = fd.getAll('tp'), tm = fd.getAll('tm'), topics = tn.map((n, i) => ({ name: n.trim(), pts: num(tp[i]), max: num(tm[i]) })).filter(q => q.name);
      if (topics.some(q => [q.pts, q.max].some(v => v != null && !(v >= 0)))) return toast('Bei den Themen dürfen nur Zahlen als Punkte stehen.', true);
      const link = fd.get('link'), url = U.safeUrl(link); if (link.trim() && !url) return toast('Der Link ist ungültig. Er muss mit https:// beginnen.', true);
      if (how === 'done' && !fd.get('kind')) return toast('Bitte angeben: echte Altklausur oder KI-Probeklausur?', true);
      ex = { taskId: id, subject: t.subject, n: t.n, kind: fd.get('kind') || null, date, minutes: em, points: pts, max, errorKinds: fd.getAll('ek'), topics, improve: fd.get('improve').trim(), link: url };
    }
    if (S.timer() && S.timer().taskId === id) { const before = Math.round(S.seconds(id, S.iso(new Date(S.timer().start))) / 60); if (await U.pauseTimer() === false) return; if (min != null && min !== before) await S.setMinutes(t, date, min); }
    else { const old = Math.round(S.seconds(id, date) / 60); if (min != null ? min !== old : old > 0) await S.setMinutes(t, date, min || 0); }
    if (t.pages && pg !== S.pages(id)) await S.setPages(t, date, pg);
    const d = { taskId: id, note: fd.get('note').trim(), questions: fd.get('questions').trim() }; if (t.type === 'buffer') d.subject = fd.get('subject') || null;
    let msg = 'Gespeichert.';
    if (ex) {
      const added = await U.saveFiles(files, 'klausur'); ex.files = [...((S.examRec(id) || {}).files || []), ...added]; await st.patch('ak:' + id, 'ak', ex);
      for (const l of fd.get('errs').split('\n').map(q => q.trim()).filter(Boolean)) { const k = l.indexOf(':'); await st.put({ id: 'error:' + st.uid(), type: 'error', subject: t.subject, ak: id, topic: k > 0 ? l.slice(0, k).trim() : '', text: k > 0 ? l.slice(k + 1).trim() : l, createdAt: new Date().toISOString() }); }
    }
    if (how === 'done' || was.done) {
      if (t.pages && S.pages(id) < t.pages) { d.done = false; d.partial = true; msg = `Als teilweise gespeichert: Es fehlen noch ${t.pages - S.pages(id)} Seiten.`; }
      else { d.done = true; d.doneDate = date; d.partial = false; msg = how === 'done' ? `${t.title} abgeschlossen.${S.seconds(id) ? '' : ' Die Lernzeit ist noch nicht erfasst.'}` : msg; }
    }
    await st.patch('task:' + id, 'task', d); closeDialog(); toast(msg);
  }

  function openMove(id) {
    const t = PX.taskById[id], eff = S.effDate(t), last = t.subject ? PX.addDays(PX.byId[t.subject].exam, -1) : PX.END;
    dialog(`${esc(t.title)} verschieben`, `<p>Aktuell geplant: ${U.long(eff)}. Spätester möglicher Tag: ${R.de(last)}.</p>${lbl('Neuer Tag', `<input type="date" name="to" min="${PX.START}" max="${last}" value="${eff}" required>`)}<p id="mvinfo" class="muted" aria-live="polite"></p>`, btn('close', 'Abbrechen') + btn('', 'Verschieben', { type: 'submit', c: 'primary' }), async fd => {
      const to = fd.get('to'); if (!to || to === eff) return toast('Bitte einen anderen Tag wählen.', true); const e = S.moveError(t, to); if (e) return toast(e, true);
      await S.move(t, to, 'von Hand'); closeDialog(); toast(`${t.title} liegt jetzt am ${R.de(to)}.`);
    });
    const f = $('#dlg form'); f.to.addEventListener('change', () => { const to = f.to.value; if (!to) return; const e = S.moveError(t, to), w = S.moveWarn(t, to), d = S.dayTasks(to); if (d.visible.filter(S.isHard).reduce((n, q) => n + S.planned(q), 0) + S.planned(t) > S.capacity(to)) w.push('der Tag ist damit voller als deine Verfügbarkeit'); $('#mvinfo').textContent = e || (w.length ? 'Beachte: ' + w.join('; ') + '.' : 'Dieser Tag passt.'); });
  }

  const busyRow = (c = {}) => `<div class="row3 busy"><input name="ct" aria-label="Verpflichtung" placeholder="z. B. Arbeit" value="${esc(c.title || '')}"><input type="time" name="cf" aria-label="von" value="${esc(c.from || '')}"><input type="time" name="cu" aria-label="bis" value="${esc(c.to || '')}"></div>`;
  function openDay(d) {
    const r = S.dayRec(d);
    dialog(`Verfügbarkeit am ${R.short(d)}`, `<p>Trage Arbeit und Termine ein. Diese Zeit zählt nicht als Lernzeit. Was nicht mehr passt, schlägt dir die App zum Verschieben vor.</p><div class="f"><span>Verpflichtungen</span><div id="busy">${[...(r.commitments || []), {}].map(busyRow).join('')}</div>${btn('addbusy', 'Termin', { i: 'plus', c: 'small' })}</div>${lbl('Verfügbare Netto-Lernstunden', `<input name="hours" inputmode="decimal" value="${esc(r.hours ?? '')}" placeholder="${nf(S.capacity(d) / 60)} (Standard)">`, 'Ein Lernblock braucht 2 Stunden. Leer lassen für den Standard.')}${lbl('Notiz zum Tag', area('note', r.note, '', 2))}`,
      btn('close', 'Abbrechen') + btn('', 'Speichern', { type: 'submit', c: 'primary' }), async fd => {
        const h = num(fd.get('hours')); if (h != null && !(h >= 0 && h <= 16)) return toast('Bitte 0 bis 16 Stunden eingeben.', true);
        const a = fd.getAll('ct'), b = fd.getAll('cf'), c = fd.getAll('cu'), l = a.map((x, i) => ({ title: x.trim(), from: b[i], to: c[i] })).filter(x => x.title || x.from || x.to);
        if (l.some(x => (x.from || x.to) && !(x.from < x.to))) return toast('Bei einem Termin fehlt eine Uhrzeit oder das Ende liegt vor dem Anfang. Termine über Mitternacht bitte auf zwei Tage aufteilen.', true);
        await st.patch('day:' + d, 'day', { date: d, hours: h, commitments: l, note: fd.get('note').trim() }); closeDialog();
        const o = S.dayTasks(d).overflow.length; if (o && d >= S.today()) openBacklog(); else toast('Verfügbarkeit gespeichert.');
      });
    $('#busy').addEventListener('change', () => { const f = $$('#busy .busy').reduce((n, q) => { const [, a, b] = $$('input', q).map(i => i.value); return a && b && a < b ? n + S.toMin(b) - S.toMin(a) : n; }, 0), base = PX.examOn(d) ? S.target(d, d).min : 600; if (f) $('#dlg [name=hours]').value = Math.floor(Math.max(0, base - f) / 120) * 2; });
  }

  function openBacklog() {
    const p = S.propose(), ok = p.filter(x => x.to), no = p.filter(x => !x.to);
    dialog('Vorschlag für offene Blöcke', !p.length ? '<p>Es gibt nichts zu verschieben. Alles Offene liegt auf heute oder später und passt in deine Zeit.</p>' : `<p>Nichts wird ohne deine Bestätigung verschoben. Pflichtblöcke ersetzen dabei Puffer- und freie Übungsblöcke, nicht deine Pausen.</p>${ok.some(x => x.warn.length) ? '<p class="muted">Einige Blöcke landen erst nach der Frist. Trägst du an einem freien Tag mehr Lernstunden ein (Kalender, Verfügbarkeit), sucht die App dort zuerst.</p>' : ''}
      ${ok.map(x => `<label class="prop"><input type="checkbox" name="m" value="${x.task.id}|${x.to}" checked><span>${dot(x.task.subject)} <b>${esc(x.task.title)}</b><small>${R.short(x.from)} → <b>${R.WD[PX.weekday(x.to)]}, ${R.short(x.to)}</b>${x.warn.length ? ` · Beachte: ${x.warn.join('; ')}` : ''}</small></span></label>`).join('')}
      ${no.length ? `<h3>Ohne Platz</h3><p class="muted">Für diese Blöcke gibt es vor der Prüfung keinen freien Platz. Du kannst an einzelnen Tagen mehr Lernzeit eintragen oder sie bewusst offen lassen.</p><ul class="plain">${no.map(x => `<li>${dot(x.task.subject)} ${esc(x.task.title)} <small>${x.warn[0]}</small></li>`).join('')}</ul>` : ''}`,
      btn('close', ok.length ? 'So lassen' : 'Schließen') + (ok.length ? btn('', 'Ausgewählte verschieben', { type: 'submit', c: 'primary' }) : ''), async fd => { const l = fd.getAll('m'); for (const e of l) { const [id, to] = e.split('|'); await S.move(PX.taskById[id], to, 'Vorschlag bestätigt'); } closeDialog(); toast(l.length === 1 ? 'Ein Block verschoben.' : `${l.length} Blöcke verschoben.`); });
  }

  function openError(id, sid) {
    const e = id ? st.get(id) : { subject: sid || (S.nextExam() || PX.SUBJECTS[0]).id };
    dialog(id ? 'Fehler bearbeiten' : 'Fehler eintragen', `${lbl('Fach', `<select name="subject">${PX.SUBJECTS.map(s => `<option value="${s.id}" ${e.subject === s.id ? 'selected' : ''}>${s.id} ${s.name}</option>`).join('')}</select>`)}${lbl('Thema', `<input name="topic" value="${esc(e.topic || '')}">`)}${lbl('Aufgabe oder Fehler', area('text', e.text, '', 3))}${lbl('Richtige Lösung oder Merksatz', area('solution', e.solution, '', 3))}`,
      (id ? btn('delerr', 'Löschen', { a: `data-id="${id}"`, c: 'danger' }) + '<span class="sp"></span>' : btn('close', 'Abbrechen')) + btn('', 'Speichern', { type: 'submit', c: 'primary' }), async fd => { if (!fd.get('text').trim()) return toast('Beschreibe kurz den Fehler.', true); await st.put({ createdAt: new Date().toISOString(), ...e, id: id || 'error:' + st.uid(), type: 'error', subject: fd.get('subject'), topic: fd.get('topic').trim(), text: fd.get('text').trim(), solution: fd.get('solution').trim() }); closeDialog(); toast('Fehler gespeichert.'); });
  }
  function reviewError(id) {
    const e = st.get(id), s = S.errorState(e);
    dialog(`Erneut lösen (${s.step} Stunden)`, `<div class="meta">${tag(e.subject)}<span>${esc(e.topic || '')}</span></div><p class="lead pre">${esc(e.text)}</p><p>Löse die Aufgabe zuerst ohne Hilfe. Danach vergleichst du.</p><details><summary>Lösung zeigen</summary><p class="pre">${esc(e.solution || 'Keine Lösung hinterlegt.')}</p></details>`, btn('', 'Noch falsch', { type: 'submit', a: 'value="no"' }) + btn('', 'Richtig gelöst', { type: 'submit', a: 'value="ok"', c: 'primary' }), async (fd, how) => {
      const now = new Date().toISOString(); if (how === 'ok') await st.patch(id, 'error', s.step === 24 ? { r24: now } : { r72: now }); else await st.patch(id, 'error', { fails: (e.fails || 0) + 1, r24: null, r72: null, cycleStart: now });
      closeDialog(); toast(how === 'ok' ? (s.step === 24 ? 'Gut. Die nächste Wiederholung kommt 72 Stunden nach dem Fehler.' : 'Geschafft. Dieser Fehler ist erledigt.') : 'Der Fehler startet neu und kommt in 24 Stunden wieder.');
    });
  }

  function aiPrompt(sid, n) {
    const s = PX.byId[sid], c = S.subj(sid), w = S.topics(sid).weak.slice(0, 6).map(t => t.name);
    return `Erstelle eine KI-Probeklausur für mein Fach ${s.name} (${sid}), HAW Hamburg, Information Engineering.\n\nGrundlage: ausschließlich die Lernunterlagen, die ich dir anhänge. Wenn etwas fehlt, frage nach, statt es zu erfinden.\n\nBezeichnung: „${sid}${n ? ` AK${n}` : ''} – KI-Probeklausur (keine echte Altklausur)“. Schreibe das gut sichtbar auf die erste Seite.\nBearbeitungszeit: ${c.examMin} Minuten.${c.examPoints ? ` Gesamtpunkte: ${c.examPoints}.` : ''}${c.examFormat ? `\nPrüfungsformat: ${c.examFormat}` : ''}\n\nAnforderungen:\n1. Niveau und Aufgabenarten wie in meinen Unterlagen, Punkte je Aufgabe angeben.${s.code ? '\n2. Mindestens die Hälfte sind echte Programmieraufgaben, die ich von Hand löse.' : '\n2. Überwiegend Rechenaufgaben mit konkreten Zahlenwerten und Einheiten.'}\n3. Zu jeder Aufgabe das Thema nennen.${w.length ? `\n4. Diese Themen fallen mir schwer, baue sie ein: ${w.join(', ')}.` : ''}\n\nGib die Musterlösung mit Punkteverteilung getrennt am Ende aus. Rechne jede Lösung vorher nach.`;
  }

  Object.assign(acts, {
    open: b => openTask(b.dataset.id), movedlg: b => openMove(b.dataset.id), day: b => openDay(b.dataset.d), backlog: openBacklog, newerr: b => openError(null, b.dataset.s), editerr: b => openError(b.dataset.id), review: b => reviewError(b.dataset.id),
    tick: async b => { const id = b.dataset.id; if (S.taskRec(id).done) return openTask(id); if (S.timer() && S.timer().taskId === id && await U.pauseTimer() === false) return; openTask(id, true); },
    startdlg: async b => { await U.startTimer(b.dataset.id); closeDialog(); }, pausedlg: async b => { if (await U.pauseTimer() !== false) openTask(b.dataset.id); },
    setdate: b => { const i = $('#dlg [name=date]'); i.value = b.dataset.d; i.dispatchEvent(new Event('change')); },
    reopen: async b => { await st.patch('task:' + b.dataset.id, 'task', { done: false, doneDate: null }); closeDialog(); toast('Der Block ist wieder offen. Zeit und Seiten bleiben gespeichert.'); },
    addtopic: () => $('#topics').insertAdjacentHTML('beforeend', topicRow()), addbusy: () => $('#busy').insertAdjacentHTML('beforeend', busyRow()),
    delerr: async b => { if (await U.confirmBox('Fehler löschen?', 'Der Eintrag verschwindet aus deiner Fehlerliste.', 'Löschen', true)) { await st.del(b.dataset.id); toast('Fehler gelöscht.'); } },
    prompt: b => { const t = PX.taskById[b.dataset.id]; return U.copy(aiPrompt(b.dataset.s || t.subject, t && t.n)); },
    rmfile: async b => { const own = b.dataset.own, r = st.get(own), f = (r.files || []).find(q => q.id === b.dataset.id); if (!f || !await U.confirmBox('Datei entfernen?', `${esc(f.name)} wird von diesem Gerät gelöscht.`, 'Entfernen', true)) return; await st.patch(own, r.type, { files: r.files.filter(q => q.id !== f.id) }); await st.delFile(f.id); toast('Datei entfernt.'); }
  });
  document.addEventListener('input', e => { const w = e.target.closest('.pages'); if (w) $$('input', w).forEach(i => { if (i !== e.target) i.value = e.target.value; }); });
  Object.assign(U, { openTask, openBacklog, openDay, fileList, num });
})();
