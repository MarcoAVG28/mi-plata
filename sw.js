// Deja la app lista para abrir sin internet. No guarda ni envía tus datos.
const VERSION = 'mi-plata-1', ARCHIVOS = ['./', 'index.html', 'estilo.css', 'logica.js', 'app.js', 'manifest.webmanifest', 'icono-180.png', 'icono-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('mi-plata-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
