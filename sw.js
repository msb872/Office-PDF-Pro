const CACHE="office-pdf-pro-v92";
const CORE=["./index.html","./manifest.webmanifest"];

self.addEventListener("message",event=>{if(event.data&&event.data.type==="SKIP_WAITING")self.skipWaiting();});

self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(CORE.map(async path=>{
   try{
    const response=await fetch(path,{cache:"no-store"});
    if(response&&response.ok) await cache.put(path,response);
   }catch(error){console.warn("PWA cache skipped:",path,error);}
  }));
  await self.skipWaiting();
 })());
});

self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith("office-pdf-pro-")&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});

self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET") return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin) return;

 // Always check the network without reusing the browser's HTTP cache.
 // The Cache API remains available as an offline fallback.
 const freshRequest=new Request(request,{cache:"no-store"});

 if(request.mode==="navigate"){
  event.respondWith((async()=>{
   try{
    const response=await fetch(freshRequest);
    if(response&&response.ok){
     const cache=await caches.open(CACHE);
     await cache.put("./index.html",response.clone());
    }
    return response;
   }catch(error){
    const cache=await caches.open(CACHE);
    return await cache.match("./index.html")||Response.error();
   }
  })());
  return;
 }

 event.respondWith((async()=>{
  try{
   const response=await fetch(freshRequest);
   if(response&&response.ok){
    const cache=await caches.open(CACHE);
    cache.put(request,response.clone()).catch(()=>{});
   }
   return response;
  }catch(error){
   const cached=await caches.match(request);
   return cached||Response.error();
  }
 })());
});
