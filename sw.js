// Network first, so your edits show up; cache is the offline fallback.
const C='rb-v37',FILES=['./','index.html','style.css','app.js','view3d.js','sim.js','simui.js','extras.js','phase5.js','flyview.js','https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>skipWaiting())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!(e.request.url.startsWith(location.origin)||e.request.url==='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'))return;
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
