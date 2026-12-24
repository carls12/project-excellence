// Prüft Plan und Auswertung ohne Browser:  node --test tests/
const test = require('node:test'), assert = require('node:assert');
require('../js/plan.js');
const PX = globalThis.PX, mem = new Map(); let v = 0;
const get = id => { const r = mem.get(id); return r && !r.deleted ? r : undefined; };
const put = r => { mem.set(r.id, { ...r }); v++; return Promise.resolve(); };
PX.store = { get, put, patch: (id, type, d) => put({ ...(get(id) || { id, type }), ...d }), all: t => [...mem.values()].filter(r => r.type === t && !r.deleted), get version() { return v; } };
require('../js/stats.js');
const S = PX.stats, reset = () => { mem.clear(); v++; };
const finish = (t, d) => { if (t.pages) S.setPages(t, d, t.pages); PX.store.patch('task:' + t.id, 'task', { done: true, doneDate: d }); };

test('50 Tage, jeder mit Inhalt', () => {
  assert.equal(PX.DAYS.length, 50);
  for (const d of PX.DAYS) assert.ok(PX.TASKS.some(t => t.date === d) || PX.examOn(d), d);
});
test('Prüfungstermine exakt', () => assert.deepEqual(PX.SUBJECTS.map(s => `${s.id} ${s.exam} ${s.time}`), [
  'SO2 2027-01-25 09:00', 'EE1 2027-01-27 14:00', 'EE2 2027-02-02 14:00', 'AD 2027-02-05 09:00', 'EL2 2027-02-09 11:00', 'EL1 2027-02-11 08:00', 'DI 2027-02-12 11:00']));
test('Drei Durchgänge, 4.200 Seiten, Kontrollpunkte', () => {
  const p = d => PX.TASKS.filter(t => t.type === 'read' && t.date <= d).reduce((s, t) => s + t.pages, 0);
  assert.deepEqual([p('2026-12-31'), p('2027-01-08'), p('2027-01-15')], [1400, 2800, 4200]);
  for (const s of PX.SUBJECTS) for (const n of [1, 2, 3]) {
    const seen = new Set(); PX.TASKS.filter(t => t.subject === s.id && t.pass === n).forEach(t => { for (let i = t.from; i <= t.to; i++) seen.add(i); });
    assert.equal(seen.size, 200);
  }
});
test('70 Klausuren, 1–10 aufsteigend, alle vor der Prüfung', () => {
  assert.equal(PX.TASKS.filter(t => t.type === 'ak').length, 70);
  for (const s of PX.SUBJECTS) {
    const l = PX.TASKS.filter(t => t.type === 'ak' && t.subject === s.id).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order);
    assert.deepEqual(l.map(t => t.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); assert.ok(l.every(t => t.date < s.exam));
  }
});
test('Freie Tage haben 10 Stunden, Prüfungstage nicht; IDs eindeutig', () => {
  for (const d of PX.DAYS) { const h = S.target(d, d).min / 60; assert.equal(h, PX.examOn(d) ? (d === '2027-02-11' ? 2 : 0) : 10, d); }
  assert.equal(new Set(PX.TASKS.map(t => t.id)).size, PX.TASKS.length);
});
test('Kalenderwochen über den Jahreswechsel', () => {
  assert.deepEqual(S.weeks().map(w => w.key), ['2026-W52', '2026-W53', '2027-W01', '2027-W02', '2027-W03', '2027-W04', '2027-W05', '2027-W06']);
});
test('Ohne Einträge ist alles null', () => {
  reset(); const a = S.actual('2026-12-01', '2027-03-01'); assert.deepEqual([a.min, a.pages, a.ak, a.blocks, S.totalPages()], [0, 0, 0, 0, 0]);
  assert.equal(S.grade('SO2', 95), null);
});
test('Seiten und Minuten: Summen, Korrekturen, kein Doppelzählen', () => {
  reset(); const t = PX.taskById['SO2-D1-B1'];
  S.setPages(t, '2026-12-25', 25); S.setPages(t, '2026-12-26', 40);
  assert.equal(S.pages(t.id, '2026-12-26'), 15); S.setPages(t, '2026-12-26', 10); assert.equal(S.pages(t.id), 10);
  PX.store.put({ id: 'a', type: 'session', kind: 'study', taskId: t.id, subject: 'SO2', date: '2026-12-25', sec: 3000 });
  S.setMinutes(t, '2026-12-25', 100); S.setMinutes(t, '2026-12-25', 100); assert.equal(S.actual('2026-12-25', '2026-12-25').min, 100);
  S.setMinutes({ id: 'spirit:morning' }, '2026-12-25', 90, 'spirit'); assert.equal(S.actual('2026-12-25', '2026-12-25').min, 100, 'Gebetszeit zählt nicht als Lernzeit');
});
test('Rückstand: erst Puffertag, Fristen eingehalten, nichts überbucht, nichts automatisch verschoben', () => {
  reset(); PX.TASKS.filter(t => t.date < '2026-12-28' && t.subject !== 'EE1').forEach(t => finish(t, t.date));
  const p = S.propose('2026-12-28', 8); assert.equal(p.length, 5); assert.ok(p.every(x => x.to === '2027-01-01'));
  assert.ok(p.every(x => S.effDate(x.task) === '2026-12-26'));
  p.forEach(x => S.move(x.task, x.to)); const d = S.dayTasks('2027-01-01');
  assert.equal(d.visible.length, 5); assert.equal(d.hidden.length, 5); assert.equal(S.movedAway('2026-12-26').length, 5);
  assert.equal(S.target('2026-12-26', '2026-12-26').min, 600, 'Soll bleibt nachvollziehbar'); assert.equal(S.propose('2026-12-28', 8).length, 0);
});
test('Großer Rückstand: jede vorgeschlagene AK/Seite liegt vor der Prüfung, Kapazität hält', () => {
  reset(); const p = S.propose('2027-01-20', 8), used = {};
  for (const x of p) if (x.to) { assert.ok(x.to < PX.byId[x.task.subject].exam && x.to >= '2027-01-20'); assert.ok(!PX.examOn(x.to)); used[x.to] = (used[x.to] || 0) + 120; }
  for (const d in used) assert.ok(used[d] + PX.TASKS.filter(t => S.isHard(t) && t.date === d).length * 120 <= 600, d);
  const w = {}; p.filter(x => x.to && x.task.type === 'ak').forEach(x => w[x.task.id] = x.to);
  for (const s of PX.SUBJECTS) for (let n = 1; n < 10; n++) { const f = i => { const id = `${s.id}-AK${i}`; return w[id] || S.effDate(PX.taskById[id]); }; if (f(n) >= '2027-01-20' && f(n + 1) >= '2027-01-20') assert.ok(f(n) <= f(n + 1) || p.some(x => x.warn.includes('ändert die AK-Reihenfolge') && [`${s.id}-AK${n}`, `${s.id}-AK${n + 1}`].includes(x.task.id)), `${s.id} AK${n}: Reihenfolge ohne Warnung geändert`); }
});
test('Reduzierte Verfügbarkeit erzeugt Vorschläge statt Überlastung', () => {
  reset(); PX.store.put({ id: 'day:2026-12-29', type: 'day', hours: 4 });
  assert.equal(S.dayTasks('2026-12-29').overflow.length, 3); const p = S.propose('2026-12-25', 6);
  assert.equal(p.length, 3); assert.ok(p.every(x => x.to === '2027-01-01'));
});
test('Verschieben hinter die Prüfung ist gesperrt', () => {
  assert.ok(S.moveError(PX.taskById['SO2-AK10'], '2027-01-25')); assert.equal(S.moveError(PX.taskById['SO2-AK10'], '2027-01-24'), '');
});
test('Fehlerwiederholung nach 24 und 72 Stunden, Note nur mit Schlüssel', () => {
  reset(); const c = '2027-01-16T10:00:00.000Z', t = Date.parse(c), h = 36e5;
  assert.equal(S.errorState({ createdAt: c }, t + 23 * h).isDue, false); assert.equal(S.errorState({ createdAt: c }, t + 24 * h).isDue, true);
  assert.equal(S.errorState({ createdAt: c, r24: 1 }, t + 71 * h).isDue, false); assert.equal(S.errorState({ createdAt: c, r24: 1 }, t + 72 * h).isDue, true);
  PX.store.put({ id: 'subject:SO2', type: 'subject', scale: [{ min: 95, grade: '1,0' }, { min: 50, grade: '4,0' }] });
  assert.equal(S.grade('SO2', 95), '1,0'); assert.equal(S.grade('SO2', 60), '4,0');
});
test('Stundenplan: keine Überschneidungen mit Terminen, Prüfung oder Gebet', () => {
  reset(); PX.store.put({ id: 'day:2027-01-16', type: 'day', commitments: [{ title: 'Arbeit', from: '10:00', to: '14:00' }] });
  for (const d of PX.DAYS) { const l = S.schedule(d).filter(x => x.kind !== 'sleep' && x.start != null); for (let i = 1; i < l.length; i++) assert.ok(l[i].start >= l[i - 1].end, d); }
});
