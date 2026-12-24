/* Dauerhafte Speicherung in IndexedDB. Jeder Eintrag ist ein eigener Datensatz mit Zeitstempel,
   dadurch lassen sich Backups von Handy und Laptop zusammenführen, ohne etwas zu überschreiben. */
(function (root) {
  const PX = root.PX = root.PX || {};
  const LOCAL_ONLY = new Set(['timer', 'backupmeta']); // gehört nur zu diesem Gerät
  const mem = new Map(), subs = new Set();
  let db = null, chan = null, version = 0, onError = e => console.error(e);

  const uid = () => (root.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const wait = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error('Speichern abgebrochen')); });
  const ask = rq => new Promise((ok, no) => { rq.onsuccess = () => ok(rq.result); rq.onerror = () => no(rq.error); });
  const changed = silent => { version++; subs.forEach(f => f(!!silent)); };

  async function open() {
    db = await new Promise((ok, no) => {
      const r = indexedDB.open('project-excellence', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('rec', { keyPath: 'id' }); r.result.createObjectStore('files', { keyPath: 'id' }); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error('Die Datenbank ist in einem anderen Tab blockiert.'));
    });
    db.onversionchange = () => db.close();
    await reload();
    if (root.BroadcastChannel) {
      chan = new BroadcastChannel('project-excellence');
      chan.onmessage = async () => { await reload(); changed(); };
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  async function reload() {
    const all = await ask(db.transaction('rec').objectStore('rec').getAll());
    mem.clear(); all.forEach(r => mem.set(r.id, r)); version++;
  }
  function write(recs) {
    const tx = db.transaction('rec', 'readwrite'), s = tx.objectStore('rec');
    recs.forEach(r => s.put(r));
    return wait(tx).then(() => { if (chan) chan.postMessage(1); }, e => { onError(e); throw e; });
  }
  const get = id => { const r = mem.get(id); return r && !r.deleted ? r : undefined; };
  const all = type => [...mem.values()].filter(r => r.type === type && !r.deleted);
  function put(rec, silent) {
    const r = { ...rec, updatedAt: new Date().toISOString() };
    mem.set(r.id, r); const p = write([r]); p.catch(() => {}); changed(silent); return p;
  }
  const patch = (id, type, data, silent) => put({ ...(get(id) || { id, type }), ...data }, silent);
  const del = id => mem.has(id) ? put({ id, type: mem.get(id).type, deleted: true }) : Promise.resolve();

  // Dateien (Klausuren, Lernmaterial, fertige Berichte, Sicherungen)
  async function putFile(f) { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(f); try { await wait(tx); } catch (e) { onError(e); throw e; } return f.id; }
  const getFile = id => ask(db.transaction('files').objectStore('files').get(id));
  const delFile = id => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').delete(id); return wait(tx); };
  const allFiles = () => ask(db.transaction('files').objectStore('files').getAll());

  const toB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  const fromB64 = (b, type) => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type }); };

  async function exportData(withFiles) {
    const out = { app: 'project-excellence', schema: 1, exportedAt: new Date().toISOString(), records: [...mem.values()].filter(r => !LOCAL_ONLY.has(r.type)), files: [] };
    if (withFiles) for (const f of await allFiles()) if (f.kind !== 'backup') out.files.push({ id: f.id, name: f.name, kind: f.kind, type: f.type, createdAt: f.createdAt, data: await toB64(f.blob) });
    return out;
  }
  function check(d) {
    if (!d || d.app !== 'project-excellence' || !Array.isArray(d.records)) throw new Error('Das ist kein Backup von Project Excellence.');
    if (d.schema > 1) throw new Error('Dieses Backup stammt aus einer neueren App-Version.');
    if (d.records.some(r => !r || typeof r.id !== 'string' || typeof r.type !== 'string')) throw new Error('Das Backup ist beschädigt. Es wurde nichts verändert.');
  }
  /* mode "merge": je Eintrag gewinnt die neuere Fassung. mode "replace": genauer Stand des Backups. */
  async function importData(d, mode) {
    check(d);
    const files = (d.files || []).map(f => ({ id: f.id, name: f.name, kind: f.kind, type: f.type, createdAt: f.createdAt, blob: fromB64(f.data, f.type) }));
    const recs = d.records.filter(r => !LOCAL_ONLY.has(r.type));
    const take = mode === 'replace' ? recs : recs.filter(r => { const m = mem.get(r.id); return !m || (r.updatedAt || '') > (m.updatedAt || ''); });
    const tx = db.transaction(['rec', 'files'], 'readwrite'), s = tx.objectStore('rec');
    if (mode === 'replace') s.clear();
    take.forEach(r => s.put(r)); files.forEach(f => tx.objectStore('files').put(f));
    await wait(tx); await reload(); if (chan) chan.postMessage(1); changed();
    return { records: take.length, files: files.length };
  }

  Object.assign(PX, { store: { open, get, all, put, patch, del, uid, putFile, getFile, delFile, allFiles, exportData, importData, check,
    subscribe: f => subs.add(f), get version() { return version; }, set onError(f) { onError = f; } } });
})(typeof window !== 'undefined' ? window : globalThis);
