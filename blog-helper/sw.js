const C='bloghelp-v20';
const CORE=['./','index.html','draft.js','manifest.json','imgs/01.jpg','imgs/02.jpg','imgs/03.jpg','imgs/04.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
// 캐시 저장소는 이 주소 전체가 함께 쓴다. 내 접두어(bloghelp-)만 지운다.
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('bloghelp-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.mode==='navigate'||u.pathname.endsWith('/index.html')){
    e.respondWith(fetch(e.request).then(r=>{const x=r.clone();caches.open(C).then(c=>c.put('index.html',x));return r}).catch(()=>caches.match('index.html').then(r=>r||caches.match('./'))));return
  }
  if(u.pathname.endsWith('/draft.js')){e.respondWith(fetch(e.request).then(r=>{const x=r.clone();caches.open(C).then(c=>c.put(e.request,x));return r}).catch(()=>caches.match(e.request)));return}
  if(u.pathname.includes('/imgs/')){e.respondWith(fetch(e.request).then(r=>{const x=r.clone();caches.open(C).then(c=>c.put(e.request,x));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));return}
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
