/* Pollos B3 PWA: solo se almacena la interfaz pública y recursos versionados.
 * La API de pedidos, autenticación, pago, comprobantes y configuración siempre
 * viaja a red; no se guarda información comercial o privada en Cache Storage.
 */
const SHELL_CACHE='b3-public-shell-v1';
const ASSET_CACHE='b3-public-assets-v1';
const SHELL=['/carta','/brand/pollos-b3-logo.webp','/brand/pwa-icon-192.png','/brand/pwa-icon-512.png'];
const API_PREFIXES=['/b3-mobile-api','/b3-mobile-config','/b3-mobile-images','/api/'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(SHELL_CACHE).then(cache=>Promise.allSettled(
  SHELL.map(url=>cache.add(new Request(url,{cache:'reload'})))
 )));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(name=>name.startsWith('b3-public-')&&
    ![SHELL_CACHE,ASSET_CACHE].includes(name)).map(name=>caches.delete(name)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 if(request.headers.has('Range')||request.headers.has('Authorization'))return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 // Legal documents are independent of the SPA shell and must not poison /carta.
 if(/^\/(?:privacidad|eliminar-cuenta)\/?$/.test(url.pathname)||url.pathname.startsWith('/legal/'))return;
 if(API_PREFIXES.some(prefix=>url.pathname===prefix||url.pathname.startsWith(prefix+'/')))return;
 // Temporary order resources and signed receipt/image URLs must never be cached.
 if(/(?:payment-receipt|interactions|reservations|order-access|auth)/i.test(url.pathname))return;
 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request);
    if(response.ok&&response.type==='basic'){
     const cache=await caches.open(SHELL_CACHE);
     await cache.put('/carta',response.clone()).catch(()=>{});
    }
    return response;
   }catch{
    return (await caches.match('/carta'))||
      new Response('Sin conexión. Conéctate para consultar productos y realizar pedidos.',{
       status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}
      });
   }
  })());
  return;
 }
 // Assets are immutable when hashed by Vite; standard static branding is updated online.
 const isAsset=url.pathname.startsWith('/assets/')||
  url.pathname.startsWith('/brand/')||url.pathname.startsWith('/menu/');
 if(!isAsset||url.search)return;
 event.respondWith((async()=>{
  const cached=await caches.match(request);
  if(cached&&url.pathname.startsWith('/assets/'))return cached;
  try{
   const response=await fetch(request);
   if(response.ok&&response.type==='basic'&&response.status===200){
    try{const cache=await caches.open(ASSET_CACHE);await cache.put(request,response.clone());}catch{/* storage quota must not block public assets */}
   }
   return response;
  }catch(error){if(cached)return cached;throw error;}
 })());
});
