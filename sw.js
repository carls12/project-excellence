/* Offline-Betrieb. Bei Änderungen an der App die Versionsnummer erhöhen. */
const CACHE = 'project-excellence-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/plan.js', 'js/store.js', 'js/stats.js', 'js/charts.js', 'js/report.js', 'js/core.js', 'js/dialogs.js', 'js/views.js', 'js/reports-view.js', 'js/main.js',
  'vendor/jspdf.umd.min.js', 'vendor/pdf-fonts.js', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'vendor/fonts/SansR.woff2', 'vendor/fonts/SansS.woff2', 'vendor/fonts/SansB.woff2', 'vendor/fonts/SerifS.woff2', 'vendor/fonts/SerifI.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('project-excellence-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html').then(i => i || fetch(e.request)) : fetch(e.request))));
});
