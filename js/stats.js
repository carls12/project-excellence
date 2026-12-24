/* Auswertung: rechnet ausschließlich mit gespeicherten Einträgen. */
(function (root) {
  const PX = root.PX, st = () => PX.store;
  const { TASKS, SUBJECTS, byId, addDays, diffDays, BLOCK_MIN, DAY_MIN, START, END, PHASE1_END } = PX;
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const DEFAULTS = { id: 'settings', type: 'settings', name: 'Carlson', fullName: 'Carlson Tantoh', theme: 'auto', dayStart: '07:30', pauses: [15, 60, 15, 30], morning: '05:30', evening: '20:30', sleep: '22:00', sound: true };
  const settings = () => ({ ...DEFAULTS, ...(st().get('settings') || {}) });
  const subj = id => ({ examMin: 90, corrMin: 30, scale: [], links: [], fileIds: [], ...(st().get('subject:' + id) || {}) });
  const dayRec = d => st().get('day:' + d) || {};
  const taskRec = id => st().get('task:' + id) || {};
  const examRec = id => st().get('ak:' + id);

  // Index je Datenstand
  let cache = null, cv = -1;
  function idx() {
    if (cv === st().version) return cache;
    const c = { secT: {}, secTD: {}, pagT: {}, pagTD: {}, sess: [], prog: [], byDate: {} };
    const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
    for (const s of st().all('session')) { add(c.secTD, s.taskId + '|' + s.date, s.sec); if (s.kind === 'study') { add(c.secT, s.taskId, s.sec); c.sess.push(s); } }
    for (const p of st().all('prog')) { add(c.pagT, p.taskId, p.pages); add(c.pagTD, p.taskId + '|' + p.date, p.pages); c.prog.push(p); }
    for (const t of TASKS) (c.byDate[effDate(t)] = c.byDate[effDate(t)] || []).push(t);
    cache = c; cv = st().version; return c;
  }

  const isHard = t => t.type === 'read' || t.type === 'ak' || t.fixed;
  const effDate = t => taskRec(t.id).date || t.date;
  const planned = t => t.type === 'ak' ? (+subj(t.subject).examMin || 90) + (+subj(t.subject).corrMin || 0) : BLOCK_MIN;
  const seconds = (id, date) => date ? idx().secTD[id + '|' + date] || 0 : idx().secT[id] || 0;
  const pages = (id, date) => (date ? idx().pagTD[id + '|' + date] : idx().pagT[id]) || 0;
  const timer = () => st().get('timer');

  function status(t) {
    const r = taskRec(t.id), tm = timer();
    if (r.done) return 'done';
    if (tm && tm.taskId === t.id) return 'active';
    if (r.partial || pages(t.id) > 0) return 'partial';
    if (seconds(t.id) > 0) return 'active';
    return r.moves && r.moves.length ? 'moved' : 'open';
  }
  const STATUS = { open: 'Offen', active: 'In Arbeit', partial: 'Teilweise', done: 'Abgeschlossen', moved: 'Verschoben' };

  function capacity(d) {
    const r = dayRec(d);
    if (r.hours != null && r.hours !== '') return +r.hours * 60;
    if (d < START || d > END) return 0;
    if (PX.examOn(d)) return TASKS.filter(t => t.date === d).length * BLOCK_MIN;
    return DAY_MIN;
  }
  const touched = t => ['done', 'partial', 'active'].includes(status(t));
  /* Pflichtblöcke zuerst; freie Übungs- und Pufferblöcke füllen nur die restliche Zeit. */
  function dayTasks(d) {
    const list = idx().byDate[d] || [], ord = t => t.order + (isHard(t) ? 0 : 20) + (effDate(t) !== t.date ? 10 : 0);
    const cap = capacity(d); let used = 0; const visible = [], overflow = [], hidden = [];
    for (const t of [...list].sort((a, b) => ord(a) - ord(b))) {
      const m = planned(t);
      if (isHard(t)) { if (used + m > cap + 1 && !touched(t)) overflow.push(t); visible.push(t); used += m; }
      else if (used + m <= cap + 1 || touched(t)) { visible.push(t); used += m; }
      else hidden.push(t);
    }
    return { visible, overflow, hidden, used, cap };
  }
  const movedAway = d => TASKS.filter(t => (taskRec(t.id).moves || []).some(m => m.from === d) && effDate(t) !== d);

  /* Stundenplan: Blöcke der Reihe nach, um Termine und echte Prüfungen herum */
  const toMin = h => { const [a, b] = String(h || '0:0').split(':'); return +a * 60 + +b; };
  const toHM = m => `${pad(Math.floor(m / 60) % 24)}:${pad(Math.round(m) % 60)}`;
  function schedule(d) {
    const s = settings(), ex = PX.examOn(d), out = [], blocked = [];
    for (const c of dayRec(d).commitments || []) if (c.from && c.to) { blocked.push([toMin(c.from), toMin(c.to)]); out.push({ kind: 'busy', start: toMin(c.from), end: toMin(c.to), title: c.title || 'Termin' }); }
    if (ex) { const a = toMin(ex.time), b = a + (+subj(ex.id).examMin || 90); blocked.push([a - 60, b + 60]); out.push({ kind: 'exam', start: a, end: b, title: `${ex.id} – echte Prüfung`, subject: ex.id }); }
    const mo = toMin(s.morning), ev = toMin(s.evening);
    out.push({ kind: 'spirit', slot: 'morning', start: mo, end: mo + 90, title: 'Tägliche dynamische Begegnung mit Gott' }, { kind: 'spirit', slot: 'evening', start: ev, end: ev + 60, title: 'Gebet für die Seelen und Gebet für mich selbst' });
    let cur = toMin(s.dayStart), i = 0;
    for (const t of dayTasks(d).visible) {
      const len = planned(t); let a = cur, hit;
      while ((hit = blocked.find(([x, y]) => a < y && a + len > x))) a = hit[1];
      const fits = a + len <= ev;
      out.push({ kind: 'task', task: t, start: fits ? a : null, end: fits ? a + len : null });
      cur = a + len + (+s.pauses[i++] || 15);
    }
    const sl = toMin(s.sleep); out.push({ kind: 'sleep', start: sl, end: mo, title: 'Schlaf und Erholung' });
    return out.sort((a, b) => (a.start == null ? ev - 1 : a.start) - (b.start == null ? ev - 1 : b.start));
  }

  // Soll (ursprünglicher Masterplan) und Ist (Einträge) für einen Zeitraum
  const inR = (d, a, b) => d >= a && d <= b;
  function target(a, b, sid) {
    const l = TASKS.filter(t => inR(t.date, a, b) && (!sid || t.subject === sid));
    return { min: l.reduce((s, t) => s + planned(t), 0), pages: l.reduce((s, t) => s + (t.pages || 0), 0), ak: l.filter(t => t.type === 'ak').length, blocks: l.length };
  }
  function actual(a, b, sid) {
    const ok = x => inR(x.date, a, b) && (!sid || x.subject === sid), c = idx();
    const done = TASKS.filter(t => { const r = taskRec(t.id); return r.done && inR(r.doneDate, a, b) && (!sid || (t.subject || r.subject) === sid); });
    const ss = c.sess.filter(ok);
    return { min: ss.reduce((s, x) => s + x.sec, 0) / 60, pages: c.prog.filter(ok).reduce((s, x) => s + x.pages, 0),
      ak: done.filter(t => t.type === 'ak').length, blocks: done.length, entries: ss.length, done };
  }
  const passPages = (sid, p) => [1, 2, 3, 4, 5].reduce((s, b) => s + pages(`${sid}-D${p}-B${b}`), 0);
  const akDone = sid => TASKS.filter(t => t.type === 'ak' && (!sid || t.subject === sid) && taskRec(t.id).done).length;
  const totalPages = () => TASKS.filter(t => t.type === 'read').reduce((s, t) => s + pages(t.id), 0);
  const backlog = (d = today()) => TASKS.filter(t => (t.type === 'read' || t.type === 'ak') && effDate(t) < d && !taskRec(t.id).done);
  const nextExam = (d = today()) => { const h = toHM(new Date().getHours() * 60 + new Date().getMinutes()); return SUBJECTS.find(s => s.exam > d || (s.exam === d && (d !== today() || s.time > h))); };
  const nextTask = sid => TASKS.filter(t => t.subject === sid && isHard(t) && !taskRec(t.id).done).sort((a, b) => effDate(a) < effDate(b) ? -1 : effDate(a) > effDate(b) ? 1 : a.order - b.order)[0];
  /* Realistisch verbleibende Zeit bis zur Prüfung: freie Tage gesamt und offene Blöcke dieses Fachs */
  function remaining(sid, d = today()) {
    const last = addDays(byId[sid].exam, -1), from = d < START ? START : d;
    const free = from <= last ? PX.range(from, last).reduce((s, x) => s + capacity(x), 0) : 0;
    const open = TASKS.filter(t => t.subject === sid && isHard(t) && !taskRec(t.id).done);
    return { days: diffDays(d, byId[sid].exam), freeMin: free, openMin: open.reduce((s, t) => s + left(t), 0), openCount: open.length };
  }
  const left = t => t.type === 'read' ? BLOCK_MIN * (1 - Math.min(1, pages(t.id) / t.pages)) : planned(t);

  // Verschieben
  function moveError(t, to) {
    if (to < START || to > END) return 'Das Datum liegt außerhalb des Plans.';
    if (t.subject && to >= byId[t.subject].exam) return `Der Block muss vor der ${t.subject}-Prüfung liegen.`;
    return '';
  }
  function moveWarn(t, to) {
    const w = [];
    if (t.type === 'read') {
      if (to > PHASE1_END) w.push('nach der Frist 15.01.');
      const nx = PX.taskById[`${t.subject}-D${t.pass + 1}-B${t.block}`];
      if (nx && !taskRec(nx.id).done && to >= effDate(nx)) w.push(`nach Beginn von D${t.pass + 1}`);
    }
    if (t.type === 'ak') {
      const a = PX.taskById[`${t.subject}-AK${t.n - 1}`], b = PX.taskById[`${t.subject}-AK${t.n + 1}`];
      if ((a && !taskRec(a.id).done && to < effDate(a)) || (b && !taskRec(b.id).done && to > effDate(b))) w.push('ändert die AK-Reihenfolge');
    }
    if (PX.examOn(to)) w.push('liegt auf einem Prüfungstag');
    return w;
  }
  const move = (t, to, reason) => { const r = taskRec(t.id); return st().patch('task:' + t.id, 'task', { taskId: t.id, date: to, moves: [...(r.moves || []), { from: effDate(t), to, at: new Date().toISOString(), reason: reason || '' }] }); };

  function propose(d = today(), hour = new Date().getHours()) {
    const over = PX.DAYS.filter(x => x >= d).flatMap(x => dayTasks(x).overflow.filter(t => !t.fixed));
    const items = [...backlog(d), ...over], ids = new Set(items.map(t => t.id)), free = {}, at = {};
    for (const x of PX.DAYS) if (x >= d) {
      const hard = (idx().byDate[x] || []).filter(t => isHard(t) && !ids.has(t.id)).reduce((s, t) => s + planned(t), 0);
      free[x] = Math.max(0, capacity(x) - hard);
      if (x === d) free[x] = Math.min(free[x], Math.max(0, 20 - hour) * 60);
    }
    const when = t => at[t.id] || effDate(t);
    const limit = t => t.type === 'read' ? (byId[t.subject].exam) : addDays(byId[t.subject].exam, -1);
    items.sort((a, b) => (a.type === b.type ? 0 : a.type === 'ak' ? -1 : 1) || (limit(a) < limit(b) ? -1 : limit(a) > limit(b) ? 1 : 0) || (a.pass || a.n) - (b.pass || b.n) || a.order - b.order);
    return items.map(t => {
      const last = addDays(byId[t.subject].exam, -1), windows = [];
      if (t.type === 'read') {
        const nx = PX.taskById[`${t.subject}-D${t.pass + 1}-B1`];
        if (nx) windows.push([d, addDays(when(nx), -1)]);
        windows.push([d, PHASE1_END], [d, last]);
      } else {
        const a = PX.taskById[`${t.subject}-AK${t.n - 1}`], b = PX.taskById[`${t.subject}-AK${t.n + 1}`];
        const lo = a && !taskRec(a.id).done && when(a) > d ? when(a) : d, hi = b && !taskRec(b.id).done && when(b) >= d ? when(b) : last;
        windows.push([lo, hi < last ? hi : last], [lo, last]);
      }
      const need = left(t);
      for (const [a, b] of windows) for (const x of PX.DAYS) if (x >= a && x <= b && !PX.examOn(x) && free[x] >= need) {
        free[x] -= need; at[t.id] = x; return { task: t, from: effDate(t), to: x, warn: moveWarn(t, x) };
      }
      return { task: t, from: effDate(t), to: null, warn: [d > last ? 'Die Prüfung ist vorbei' : 'Kein freier Block vor der Prüfung'] };
    }).filter(p => p.to !== p.from);
  }

  // Fehlerliste mit Wiederholung nach 24 und 72 Stunden
  function errorState(e, now = Date.now()) {
    if (e.r24 && e.r72) return { step: 'fertig', due: null, isDue: false };
    const h = e.r24 ? 72 : 24, due = Date.parse(e.cycleStart || e.createdAt) + h * 36e5;
    return { step: h, due, isDue: due <= now };
  }
  function errors(filter = {}) {
    const d = today();
    return st().all('error').filter(e => !filter.subject || e.subject === filter.subject).map(e => ({ ...e, state: errorState(e) }))
      .filter(e => !filter.open || e.state.step !== 'fertig')
      .map(e => ({ ...e, prio: (e.state.step === 'fertig' ? -1000 : 0) + (e.state.isDue ? 100 : 0) + (e.fails || 0) * 25 + Math.max(0, 40 - Math.max(0, diffDays(d, byId[e.subject].exam))) }))
      .sort((a, b) => b.prio - a.prio || (a.state.due || 0) - (b.state.due || 0));
  }

  const akResults = sid => TASKS.filter(t => t.type === 'ak' && (!sid || t.subject === sid)).map(t => ({ task: t, ...(examRec(t.id) || {}), done: !!taskRec(t.id).done }))
    .filter(x => x.done || x.points != null);
  const pct = x => x.points != null && +x.max > 0 ? x.points / x.max * 100 : null;
  function grade(sid, p) {
    const rows = (subj(sid).scale || []).filter(r => r.min !== '' && r.min != null && r.grade).sort((a, b) => b.min - a.min);
    if (!rows.length || p == null) return null;
    const hit = rows.find(r => p >= +r.min); return hit ? hit.grade : 'unter der niedrigsten eingetragenen Stufe';
  }
  function topics(sid) {
    const m = {}, g = (s, n) => m[s + '|' + n.trim().toLowerCase()] = m[s + '|' + n.trim().toLowerCase()] || { subject: s, name: n.trim(), pts: 0, max: 0, errors: 0 };
    for (const x of akResults(sid)) for (const t of x.topics || []) if (t.name && t.name.trim()) { const e = g(x.task.subject, t.name); if (t.pts !== '' && t.pts != null && +t.max > 0) { e.pts += +t.pts; e.max += +t.max; } }
    for (const e of st().all('error')) if (e.topic && e.topic.trim() && (!sid || e.subject === sid) && errorState(e).step !== 'fertig') g(e.subject, e.topic).errors++;
    const l = Object.values(m).map(t => ({ ...t, pct: t.max ? t.pts / t.max * 100 : null }));
    return { strong: l.filter(t => t.pct != null && t.pct >= 70 && !t.errors).sort((a, b) => b.pct - a.pct),
      weak: l.filter(t => t.errors || (t.pct != null && t.pct < 70)).sort((a, b) => (a.pct == null ? 60 : a.pct) - a.errors * 10 - ((b.pct == null ? 60 : b.pct) - b.errors * 10)), all: l };
  }

  function recommend(d = today()) {
    let c = TASKS.filter(t => isHard(t) && !taskRec(t.id).done && effDate(t) <= d && (!t.subject || byId[t.subject].exam > d));
    if (!c.length) { const f = TASKS.filter(t => isHard(t) && !taskRec(t.id).done && effDate(t) > d).map(effDate).sort()[0]; c = TASKS.filter(t => isHard(t) && !taskRec(t.id).done && effDate(t) === f); }
    const best = c.map(t => {
      const days = Math.max(1, diffDays(d, byId[t.subject].exam)), late = Math.max(0, diffDays(effDate(t), d));
      const res = akResults(t.subject).map(pct).filter(p => p != null), miss = res.length ? 100 - res.reduce((a, b) => a + b, 0) / res.length : null;
      const openE = errors({ subject: t.subject, open: true }).length, why = [`Prüfung in ${days} ${days === 1 ? 'Tag' : 'Tagen'}`];
      if (late) why.push(`${late} ${late === 1 ? 'Tag' : 'Tage'} im Rückstand`);
      if (miss != null) why.push(`im Schnitt fehlen ${Math.round(miss)} % der Punkte`);
      if (openE) why.push(`${openE} offene Fehler`);
      return { task: t, why, score: 120 / days + Math.min(late, 10) * 3 + (d > PHASE1_END && t.type !== 'read' ? 40 : 0) + (miss || 0) * .3 + openE - t.order * .1 };
    }).sort((a, b) => b.score - a.score)[0];
    return best || null;
  }

  // Kalenderwochen des Plans
  const weeks = () => { const r = []; for (let m = PX.monday(START); m <= END; m = addDays(m, 7)) { const w = PX.isoWeek(m); r.push({ key: `${w.year}-W${pad(w.week)}`, week: w.week, year: w.year, from: m, to: addDays(m, 6) }); } return r; };
  const spirit = d => { const r = st().get('spirit:' + d) || {}; return { ...r, morningMin: Math.round(seconds('spirit:morning', d) / 60), eveningMin: Math.round(seconds('spirit:evening', d) / 60) }; };

  // Einträge setzen
  function setMinutes(task, date, min, kind = 'study') {
    const id = `session:manual:${task.id}:${date}`, timerSec = seconds(task.id, date) - ((st().get(id) || {}).sec || 0);
    if (Math.round(seconds(task.id, date) / 60) === Math.round(min)) return Promise.resolve();
    return st().put({ id, type: 'session', taskId: task.id, subject: task.subject || taskRec(task.id).subject || null, kind, date, sec: Math.round(min * 60) - timerSec, src: 'manual' });
  }
  function setPages(task, date, total) {
    total = Math.max(0, Math.min(task.pages, Math.round(total)));
    const others = st().all('prog').filter(p => p.taskId === task.id && p.date !== date).sort((a, b) => a.date < b.date ? 1 : -1);
    let need = total - others.reduce((s, p) => s + p.pages, 0);
    for (const p of others) { if (need >= 0) break; const cut = Math.min(p.pages, -need); st().put({ ...p, pages: p.pages - cut }, true); need += cut; }
    return st().put({ id: `prog:${task.id}:${date}`, type: 'prog', taskId: task.id, subject: task.subject, date, pages: need });
  }

  Object.assign(PX, { stats: { today, iso, settings, subj, dayRec, taskRec, examRec, effDate, planned, seconds, pages, timer, status, STATUS, capacity, dayTasks, movedAway, schedule, toMin, toHM,
    target, actual, passPages, akDone, totalPages, backlog, nextExam, nextTask, remaining, moveError, moveWarn, move, propose, errors, errorState, akResults, pct, grade, topics, recommend, weeks, spirit, setMinutes, setPages, isHard } });
})(typeof window !== 'undefined' ? window : globalThis);
