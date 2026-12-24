/* Masterplan: Daten und taggenaue Aufgaben. Reine Funktionen, ohne Browser testbar. */
(function (root) {
  const PX = root.PX = root.PX || {};
  const START = '2026-12-25', END = '2027-02-12', PHASE1_END = '2027-01-15', BUFFER_DAY = '2027-01-01';
  const PAGES = 200, BLOCK_PAGES = 40, BLOCK_MIN = 120, DAY_MIN = 600;

  // Reihenfolge = Farbreihenfolge (auf Farbfehlsichtigkeit geprüft)
  const SUBJECTS = [
    { id: 'SO2', name: 'Software Construction 2', exam: '2027-01-25', time: '09:00', light: '#257de0', dark: '#338ced', code: true },
    { id: 'EE1', name: 'Elektrotechnik 1', exam: '2027-01-27', time: '14:00', light: '#f47230', dark: '#e76624' },
    { id: 'EE2', name: 'Elektrotechnik 2', exam: '2027-02-02', time: '14:00', light: '#00b894', dark: '#00a888' },
    { id: 'AD', name: 'Algorithmen und Datenstrukturen', exam: '2027-02-05', time: '09:00', light: '#f2a600', dark: '#d28e05', code: true },
    { id: 'EL2', name: 'Elektronik 2', exam: '2027-02-09', time: '11:00', light: '#ee7fac', dark: '#e24d8b' },
    { id: 'EL1', name: 'Elektronik 1', exam: '2027-02-11', time: '08:00', light: '#008a17', dark: '#0aac23' },
    { id: 'DI', name: 'Digitaltechnik', exam: '2027-02-12', time: '11:00', light: '#6a4ce2', dark: '#9887ef' }
  ];
  const byId = Object.fromEntries(SUBJECTS.map(s => [s.id, s]));

  const PASSES = {
    1: { name: 'Lesen & verstehen', detail: 'Vollständig lesen und verstehen.', code: 'Codebeispiele selbst eintippen und ausführen.' },
    2: { name: 'Durcharbeiten & rechnen', detail: 'Vollständig durcharbeiten und alle Aufgaben selbst rechnen.', code: 'Programmieraufgaben ohne Vorlage selbst lösen.' },
    3: { name: 'Abrufen & Lücken schließen', detail: 'Erst aus dem Kopf abrufen, dann alle Seiten wiederholen und Lücken schließen.', code: 'Kernprogramme aus dem Gedächtnis schreiben und testen.' }
  };

  // Datumsrechnung nur in UTC auf reinen Kalendertagen, damit nichts durch Zeitzonen springt
  const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const diffDays = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
  const weekday = d => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; // 0 = Montag
  const monday = d => addDays(d, -weekday(d));
  function isoWeek(d) {
    const thu = addDays(monday(d), 3), y = +thu.slice(0, 4);
    return { year: y, week: 1 + Math.floor(diffDays(y + '-01-01', thu) / 7) };
  }
  const range = (a, b) => { const r = []; for (let d = a; d <= b; d = addDays(d, 1)) r.push(d); return r; };
  const DAYS = range(START, END);

  const AK_PLAN = {
    '2027-01-16': ['SO2 1', 'SO2 2', 'EE1 1'],
    '2027-01-17': ['SO2 3', 'EE1 2', 'EE2 1'],
    '2027-01-18': ['SO2 4', 'EE1 3', 'AD 1'],
    '2027-01-19': ['SO2 5', 'EE1 4', 'EE2 2'],
    '2027-01-20': ['SO2 6', 'EE1 5', 'EE2 3'],
    '2027-01-21': ['SO2 7', 'EE1 6', 'EE2 4'],
    '2027-01-22': ['SO2 8', 'EE1 7', 'EE2 5', 'AD 2'],
    '2027-01-23': ['SO2 9', 'EE1 8', 'EE2 6', 'AD 3'],
    '2027-01-24': ['SO2 10', 'EE1 9'],
    '2027-01-26': ['EE1 10', 'EE2 7', 'AD 4'],
    '2027-01-28': ['EE2 8', 'AD 5', 'EL2 1', 'DI 1'],
    '2027-01-29': ['AD 6', 'EL2 2', 'EL1 1', 'DI 2'],
    '2027-01-30': ['EE2 9', 'AD 7', 'EL2 3', 'EL1 2'],
    '2027-01-31': ['AD 8', 'EL2 4', 'EL1 3', 'DI 3'],
    '2027-02-01': ['EE2 10', 'EL2 5', 'EL1 4', 'DI 4'],
    '2027-02-03': ['AD 9', 'EL2 6', 'EL1 5', 'DI 5'],
    '2027-02-04': ['AD 10', 'EL2 7', 'EL1 6', 'DI 6'],
    '2027-02-06': ['EL2 8', 'EL1 7', 'DI 7'],
    '2027-02-07': ['EL2 9', 'EL1 8', 'DI 8'],
    '2027-02-08': ['EL2 10', 'EL1 9', 'DI 9'],
    '2027-02-10': ['EL1 10', 'DI 10']
  };

  function build() {
    const t = [];
    const firstDays = { 1: '2026-12-25', 2: '2027-01-02', 3: '2027-01-09' };
    for (const pass of [1, 2, 3]) SUBJECTS.forEach((s, i) => {
      const date = addDays(firstDays[pass], i);
      for (let b = 1; b <= 5; b++) {
        const from = (b - 1) * BLOCK_PAGES + 1, to = b * BLOCK_PAGES, p = PASSES[pass];
        t.push({ id: `${s.id}-D${pass}-B${b}`, type: 'read', subject: s.id, pass, block: b, from, to, pages: BLOCK_PAGES, date, order: b,
          title: `${s.id} D${pass} · S. ${from}–${to}`, detail: p.detail + (s.code ? ' ' + p.code : '') });
      }
    });
    for (let b = 1; b <= 5; b++) t.push({ id: `PUFFER-B${b}`, type: 'buffer', subject: null, date: BUFFER_DAY, order: b,
      title: `Puffer ${b}`, detail: 'Rückstände aufholen und Fehler wiederholen.' });

    for (const [date, list] of Object.entries(AK_PLAN)) {
      list.forEach((e, i) => {
        const [sid, n] = e.split(' ');
        t.push({ id: `${sid}-AK${n}`, type: 'ak', subject: sid, n: +n, date, order: i + 1, title: `${sid} AK${n}`,
          detail: 'Unter Prüfungsbedingungen schreiben, danach sofort korrigieren.' });
      });
      // Freie Blöcke: das Fach mit der nächstgelegenen Prüfung zuerst
      const next = SUBJECTS.filter(s => s.exam > date);
      let o = list.length + 1;
      const focus = (s, title, detail, fixed) => t.push({ id: `F-${date}-${o}`, type: 'focus', subject: s.id, date, order: o++, title: `${s.id} ${title}`, detail, fixed: !!fixed });
      if (date === '2027-01-24') focus(byId.SO2, 'Fehlerkorrektur', 'Alle offenen SO2-Fehler noch einmal selbst lösen.', true);
      const kinds = s => [
        ['Fehleranalyse', 'Fehler aus den Probeklausuren verstehen, eintragen und erneut lösen.'],
        ['Formeln & Konzepte', s.code ? 'Kernkonzepte und Syntax aus dem Kopf aufschreiben, dann abgleichen.' : 'Formelsammlung aus dem Kopf aufschreiben, dann abgleichen.'],
        s.code ? ['Programmieren', 'Typische Prüfungsaufgaben selbst programmieren und testen.'] : ['Rechnen', 'Typische Prüfungsaufgaben ohne Lösung rechnen.']];
      for (let k = 0; o <= 5; k++) { const s = next[k === 1 && next.length > 1 ? 1 : 0]; const [a, b] = kinds(s)[k % 3]; focus(s, a, b); }
    }
    t.push({ id: 'F-2027-02-11-1', type: 'focus', subject: 'DI', date: '2027-02-11', order: 1, title: 'DI Fehler wiederholen', detail: 'Nach der EL1-Prüfung in Ruhe die offenen DI-Fehler wiederholen.', fixed: true });
    return t;
  }

  const TASKS = build();
  Object.assign(PX, { START, END, PHASE1_END, BUFFER_DAY, PAGES, BLOCK_PAGES, BLOCK_MIN, DAY_MIN, SUBJECTS, byId, PASSES, DAYS, TASKS,
    taskById: Object.fromEntries(TASKS.map(x => [x.id, x])), addDays, diffDays, weekday, monday, isoWeek, range,
    TOTAL_PAGES: 4200, TOTAL_AK: 70,
    examOn: d => SUBJECTS.find(s => s.exam === d) });
})(typeof window !== 'undefined' ? window : globalThis);
