/* 현장 30초 서비스워커
   갓길에서 전파가 약해도 열리도록 페이지·자료·아이콘을 미리 저장한다.
   내용을 고치면 VERSION을 올려야 폰에 새 화면이 내려간다. */

const VERSION = "v9-20261207";
const CACHE = `driver30s-${VERSION}`;
const BASE = self.registration.scope;

const ASSETS = [
  "",
  "index.html",
  "accident/",
  "accident/index.html",
  "warning/",
  "warning/index.html",
  "tow/",
  "tow/index.html",
  "fuel/",
  "fuel/index.html",
  "assets/style.css",
  "assets/app.js",
  "assets/icons.js",
  "assets/accident.js",
  "assets/warning.js",
  "assets/tow.js",
  "assets/fuel.js",
  "assets/home-fuel.js",
  "assets/region-geo.js",
  "data/rules.json",
  "data/warnings.json",
  "data/tow.json",
  "data/fuel.json",
  "data/fuel-regions.json",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon.svg",
];

const urls = ASSETS.map((p) => new URL(p, BASE).href);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(urls))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // 같은 주소에 다른 앱(상위 car-tow-guide 등)의 캐시가 함께 있다.
      // 내 캐시만 지우고, 남의 캐시는 건드리지 않는다.
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith("driver30s-") && k !== CACHE).map((k) => caches.delete(k))
      );
      await primeCache();
      await self.clients.claim();
    })()
  );
});

// 상위 사이트 서비스워커가 캐시를 지웠을 때도 다시 채운다.
async function primeCache() {
  const cache = await caches.open(CACHE);
  await Promise.all(
    urls.map(async (u) => {
      const hit = await cache.match(u);
      if (hit) return;
      try {
        const res = await fetch(u, { cache: "no-cache" });
        if (res && res.ok) await cache.put(u, res);
      } catch (err) {
        /* 오프라인이면 다음에 다시 시도한다 */
      }
    })
  );
}

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "prime") {
    event.waitUntil(primeCache());
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch (err) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    const home = await cache.match(new URL("index.html", BASE).href);
    if (home) return home;
    return new Response(
      "<!doctype html><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>오프라인</title><body style='background:#0b1118;color:#eef4f9;font-family:sans-serif;padding:24px'><h1>지금은 저장된 화면만 열립니다</h1><p>전파가 잡히면 다시 열어 주세요. 급하면 119 · 112 · 1588-2504로 전화하세요.</p></body>",
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) {
    // 뒤에서 조용히 최신본으로 갱신한다(다음 실행부터 반영).
    fetch(request)
      .then((res) => {
        if (res && res.ok) cache.put(request, res.clone());
      })
      .catch(() => {});
    return hit;
  }
  try {
    const res = await fetch(request);
    if (res && res.ok) cache.put(request, res.clone());
    return res;
  } catch (err) {
    return new Response("", { status: 504 });
  }
}
