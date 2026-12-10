/* 옛 서비스워커 정리용 — 앱은 별도 주소(zzghdwn0405-byte.github.io/driver-30s/)로 옮겼다.
   새 앱도 같은 접두어(driver30s-)를 쓰므로, 이 폴더 주소만 담긴 캐시만 지운다. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k.indexOf('driver30s-') === 0; }).map(function (k) {
          return caches.open(k).then(function (c) { return c.keys(); }).then(function (reqs) {
            var old = reqs.length && reqs.every(function (r) { return r.url.indexOf('/car-tow-guide/driver-30s/') > -1; });
            return old ? caches.delete(k) : false;
          });
        }));
      })
      .then(function () { return self.registration.unregister(); })
  );
});
