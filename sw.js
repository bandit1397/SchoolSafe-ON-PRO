/* 오프라인 동작용 서비스워커 — 앱 파일을 캐시 */
const CACHE = 'ssp-v3';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'css/app.css',
  'vendor/qrcode.js', 'vendor/jsQR.js',
  'js/core.js', 'js/content.js', 'js/seed.js', 'js/ai.js', 'js/main.js',
  'js/pages/home.js', 'js/pages/alert.js', 'js/pages/patrol.js', 'js/pages/manual.js', 'js/pages/firstaid.js',
  'js/pages/hazard.js', 'js/pages/log.js', 'js/pages/visit.js', 'js/pages/handover.js', 'js/pages/stats.js', 'js/pages/settings.js'
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
/* 같은 출처 파일: 네트워크 우선(최신 반영), 실패하면 캐시 */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
