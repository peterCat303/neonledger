/* NEON LEDGER PWA · Service Worker:预缓存全部静态资源,离线可用 */
const VERSION='neon-ledger-pwa-v1.1.0';
const CORE=[
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/icons.js',
  './js/data.js',
  './js/app.js',
  './fonts/Rajdhani-Medium.ttf',
  './fonts/Rajdhani-SemiBold.ttf',
  './fonts/Rajdhani-Bold.ttf',
  './fonts/ShareTechMono-Regular.ttf',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install',e=>{
  e.waitUntil(
    caches.open(VERSION).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(k=>k!==VERSION).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;

  /* 页面导航:网络优先,离线回退缓存外壳 */
  if(req.mode==='navigate'){
    e.respondWith(
      fetch(req).then(res=>{
        const copy=res.clone();
        caches.open(VERSION).then(c=>c.put('./index.html',copy));
        return res;
      }).catch(()=>caches.match('./index.html'))
    );
    return;
  }

  /* 静态资源:缓存优先,未命中走网络并写入缓存 */
  e.respondWith(
    caches.match(req).then(hit=>hit||fetch(req).then(res=>{
      if(res&&res.status===200){
        const copy=res.clone();
        caches.open(VERSION).then(c=>c.put(req,copy));
      }
      return res;
    }))
  );
});