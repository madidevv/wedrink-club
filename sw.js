// Service Worker: сохраняет приложение на телефоне, чтобы оно открывалось быстро и без интернета.
// При изменении файлов увеличьте номер версии — у клиентов подтянется новая версия.
const CACHE = 'club-v11';
const FILES = ['./', './index.html', './manifest.json', './css/app.css', './js/config.js', './js/vendor/qrcode.js', './js/data.js', './js/app.js', './icons/icon-192.png', './icons/icon-512.png',
  './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/favicon-64.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

// Сначала сеть (свежая версия), без сети — сохранённая копия
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  // Только файлы самого приложения: ответы сервера клуба (баланс, личные данные) не кэшируем
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then(hit => hit || caches.match('./index.html')))
  );
});
