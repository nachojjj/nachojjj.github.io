// Permite abrir la app sin internet y recibe los avisos
const C='munitrack-v1';
const BASE=['./','index.html','styles.css','config.js','icons.js','db.js','app.js','manifest.webmanifest','logo-192.png','logo-512.png','icono-android-192.png','icono-android-512.png','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'];
const LIB=['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(BASE.map(u=>c.add(u).catch(()=>{})))))});
// borra solo las copias viejas de MuniTrack: MuniFlow y MuniList comparten la dirección y guardan las suyas
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('munitrack-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url),own=u.origin===location.origin;
 if(r.method!=='GET'||(!own&&!LIB.includes(u.hostname)))return;
 const keep=res=>{if(res.ok||res.type==='opaque'){const copy=res.clone();caches.open(C).then(c=>c.put(r,copy))}return res};
 const saved=o=>caches.open(C).then(c=>c.match(r,o));
 e.respondWith(own?fetch(r.url,{cache:'no-cache'}).then(keep).catch(()=>saved({ignoreSearch:true})):saved().then(h=>h||fetch(r).then(keep)))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}
 e.waitUntil(self.registration.showNotification(d.titulo||'MuniTrack',{body:d.texto||'',tag:d.marca||'munitrack',renotify:true,icon:'icono-android-192.png',lang:'es',data:d,
  actions:d.hecho?[{action:'hecho',title:'Ya está'}]:[]}))});
// "Ya está" tilda el cuidado sin abrir la app
importScripts('config.js');
async function tildar(d){
 try{const r=await fetch(CONFIG.url+'/functions/v1/munitrack-avisos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hecho:d.hecho,u:d.u})});if(!r.ok)throw 0}
 catch(x){await self.registration.showNotification('No se pudo marcar',{body:d.titulo+' Abrí MuniTrack y marcalo ahí.',tag:d.marca,icon:'icono-android-192.png',lang:'es'})}}
self.addEventListener('notificationclick',e=>{e.notification.close();const d=e.notification.data||{};
 if(e.action==='hecho')return e.waitUntil(tildar(d));
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const w=l.find(c=>c.url.startsWith(self.registration.scope));
  if(w){w.postMessage({ver:'hoy'});return w.focus()}return self.clients.openWindow('./')}))});
