/* 옛 견인비 계산기 서비스워커 정리용 — 계산기는 별도 주소(zzghdwn0405-byte.github.io/tow-calc/)로 옮겼다. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf('tow-calc-') === 0; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.registration.unregister(); })
  );
});
self.addEventListener('fetch', function () { /* 네트워크 그대로 */ });
