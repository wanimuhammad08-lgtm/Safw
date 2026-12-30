// Bump alongside public/quran-worker.js whenever the offline shell changes.
// A new script URL prevents register() from returning last release's active worker
// while it checks for an update in the background.
const version=6;
const workerPath="/quran-worker.js?v="+version;
const cacheName="safw-offline-reader-"+version;
const required=["naskh.woff2","reader.js","store.js","index.html","reader.css","OFL.txt"];
let preparing;

async function install(){
  if(!navigator.serviceWorker || !window.isSecureContext || !window.indexedDB || !crypto.subtle || !window.caches)throw Error();
  const registration=await navigator.serviceWorker.register(workerPath,{scope:"/offline/",updateViaCache:"none"});
  const worker=registration.installing || registration.waiting || registration.active;
  if(!worker || worker.scriptURL!==new URL(workerPath,location.origin).href)throw Error();
  if(worker.state!=="activated")await new Promise((resolve,reject)=>{
    function finish(ok){
      clearTimeout(timer);
      worker.removeEventListener("statechange",changed);
      if(ok)resolve();else reject(Error());
    }
    function changed(){
      if(worker.state==="activated")finish(true);
      if(worker.state==="redundant")finish(false);
    }
    const timer=setTimeout(()=>finish(false),45000);
    worker.addEventListener("statechange",changed);
    changed();
  });
  if(registration.active!==worker)throw Error();
  const shell=await caches.open(cacheName);
  // Repair a partial eviction without invalidating the user's IndexedDB library.
  const missing=[];
  for(const name of required){
    const path="/offline/"+name;
    if(!(await shell.match(path))?.ok)missing.push(new Request(path,{credentials:"omit",cache:"reload"}));
  }
  if(missing.length)await shell.addAll(missing);
  for(const name of required)if(!(await shell.match("/offline/"+name))?.ok)throw Error();
}
export function prepare(){
  if(!preparing)preparing=install().finally(()=>{preparing=null;});
  return preparing;
}
