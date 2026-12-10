/* 카투가이드 서비스워커 — 앱 셸 오프라인 캐시 */
const CACHE = 'car-tow-guide-v34';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './data.js',
  './changelog.js',
  './whatsnew.js',
  './whatsnew.css',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './fonts/Pretendard-Regular.woff2',
  './fonts/Pretendard-Medium.woff2',
  './fonts/Pretendard-SemiBold.woff2',
  './fonts/Pretendard-Bold.woff2',
  './fonts/Pretendard-ExtraBold.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    // 캐시 저장소는 이 주소(origin) 전체가 함께 쓰므로 이 앱의 옛 버전만 지운다.
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith('car-tow-guide-') && k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // 이 앱의 파일만 다룬다. 그 밖의 주소는 가로채지 않는다
  // (다른 화면이 이 앱의 오프라인 홈으로 저장되어 섞이지 않게).
  const base = new URL('./', self.location).pathname;
  if (!url.pathname.startsWith(base)) return;
  const rel = url.pathname.slice(base.length);
  const isPage = rel === '' || rel === 'index.html';
  if (req.mode === 'navigate' ? !isPage : !(isPage || /^[^/]+\.(?:js|css|json)$/.test(rel) || /^(?:fonts|icons|imgs)\//.test(rel))) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        // 정상 응답만 저장한다 — 리다이렉트된 응답을 저장하면 오프라인에서 화면 열기가 실패한다
        if (res && res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 앱 코드·데이터(js/css/json)는 '네트워크 먼저' — 온라인이면 새로고침 한 번에 새 버전이 뜬다.
  // 3.5초 안에 못 받거나 오프라인이면 저장해 둔 것으로 연다(지하주차장 같은 현장 대비).
  if (/\.(?:js|css|json)$/.test(url.pathname)) {
    event.respondWith(networkFirst(req));
    return;
  }

  event.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});

function networkFirst(req) {
  return new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    const fromCache = () => caches.match(req);
    const timer = setTimeout(() => { fromCache().then(hit => { if (hit) finish(hit); }); }, 3500);
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res && res.ok && !res.redirected) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      finish(res);
    }).catch(() => {
      fromCache().then(hit => finish(hit || Response.error()));
    });
  });
}
