// 블로그 발행 도우미는 독립 저장소로 옮겼습니다.
// https://zzghdwn0405-byte.github.io/blog-helper/
// 이 폴더의 예전 서비스워커는 스스로 등록을 해제하고 캐시(bloghelp-)를 비웁니다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try {
      const ks = await caches.keys();
      await Promise.all(ks.filter(k => k.startsWith('bloghelp-')).map(k => caches.delete(k)));
    } catch (err) {}
    try { await self.registration.unregister(); } catch (err) {}
  })());
});
self.addEventListener('fetch', e => { e.respondWith(fetch(e.request).catch(() => caches.match(e.request))); });
