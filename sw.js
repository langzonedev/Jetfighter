const RELEASE='a8d405bc93628f88',CACHE='jetfighter-release-'+RELEASE;
const SCOPE=new URL(self.registration.scope);
const ASSETS=['index.html','style.css','game.mjs','flight.mjs','world.mjs','crash.mjs','combat.mjs','course.mjs','manifest.webmanifest','icon.svg'];
const url=p=>new URL(p+'?r='+RELEASE,SCOPE).href;
function fingerprint(s){
 let h=14695981039346656037n;
 for(let i=0;i<s.length;i++){h^=BigInt(s.charCodeAt(i));h=BigInt.asUintN(64,h*1099511628211n);}
 return h.toString(16).padStart(16,'0');
}
// Only activate when the complete matching release has downloaded and been
// verified. A partial CDN rollout cannot replace the last working shell.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const manifest=await fetch(url('release.json'),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Release manifest unavailable');return r.json();});
 if(manifest.release!==RELEASE)throw Error('Release manifest mismatch');
 const downloads=await Promise.all(ASSETS.map(async p=>{
  const response=await fetch(url(p),{cache:'no-store'});if(!response.ok||fingerprint(await response.clone().text())!==manifest.assets[p])throw Error('Release asset mismatch: '+p);
  return [url(p),response];
 }));
 const cache=await caches.open(CACHE);
 try{await Promise.all(downloads.map(([key,response])=>cache.put(key,response)));}
 catch(err){await caches.delete(CACHE);throw err;}
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 // Keep the prior generation for any older tabs finishing a flight.
 const keys=(await caches.keys()).filter(k=>k.startsWith('jetfighter-')&&k!==CACHE);
 await Promise.all(keys.slice(0,-1).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data?.type==='GET_RELEASE')e.ports[0]?.postMessage({release:RELEASE});});
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==SCOPE.origin||!u.pathname.startsWith(SCOPE.pathname))return;
 const file=u.pathname.slice(SCOPE.pathname.length);
 if(file==='release.json'){e.respondWith(fetch(req,{cache:'no-store'}));return;}
 if(req.mode==='navigate'){
  e.respondWith((async()=>{
   // Online opens always revalidate the shell; cached HTML is offline only.
   try{const fresh=await fetch(req,{cache:'no-store'});if(fresh.ok)return fresh;}catch{}
   const cached=await (await caches.open(CACHE)).match(url('index.html'));
   return cached||Response.error();
  })());return;
 }
 if(!ASSETS.includes(file))return;
 e.respondWith((async()=>{
  // Fingerprinted assets are immutable. Never substitute an unversioned or
  // mismatched asset from a different release.
  if(u.searchParams.has('r')){const hit=await caches.match(req);if(hit)return hit;}
  return fetch(req,{cache:'no-store'});
 })());
});
