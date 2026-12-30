import {digital,editions,scripts} from "./digital";
import {plain} from "./reader";

async function digest(bytes){
  const sum=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,"0")).join("");
}
async function cacheFont(cache,script,page,signal){
  const name=script==="indopak"?"nastaleeq/indopak/indopak-nastaleeq-waqf-lazim-v4.2.1":
    (script==="tajweed"?"v4/colrv1":"v2")+"/woff2/p"+page;
  const url="https://verses.quran.com/fonts/quran/hafs/"+name+".woff2";
  let response=await cache.match(url);
  const saved=!!response;
  if(!saved)response=await fetch(url,{signal,credentials:"omit"});
  if(!response.ok)throw Error("Page font unavailable");
  const bytes=await response.arrayBuffer();
  if(new DataView(bytes).getUint32(0)!==0x774f4632)throw Error("Invalid font");
  if(!saved)await cache.put(url,new Response(bytes));
  return {page,url,bytes:bytes.byteLength,sha:await digest(bytes)};
}

export async function stylePack(row,script,id,signal,report){
  const data=JSON.parse(new TextDecoder().decode(row.bytesData));
  const extra=editions.find(([key])=>key===id);
  const tr=extra && await digital(id,signal);
  const style=script==="naskh"?null:await digital(script==="indopak"?"indopak":"v2",signal);
  const pages=new Set();
  const lines=data.verses.map(([key])=>{
    const display=style?.get(key);
    if(style && !display)throw Error("No matching script");
    if(display)pages.add(script==="indopak"?0:display[0]);
    const translation=extra?plain(tr.get(key)):null;
    if(extra&&!translation)throw Error("No matching translation");
    return [key,display??null,translation];
  });
  const cache=await caches.open("safw-reader-fonts-v1");
  const fonts=[];
  const list=Array.from(pages);
  for(let i=0;i<list.length;i+=4){
    signal.throwIfAborted();
    report(row.title+" · Saving "+scripts[script]+" fonts "+Math.min(i+4,list.length)+" / "+list.length);
    fonts.push(...await Promise.all(list.slice(i,i+4).map(page=>cacheFont(cache,script,page,signal))));
  }
  const title=extra?.[1] || (id===20?"English · Saheeh International":"");
  const display=JSON.stringify({script,id,title,lines,fonts});
  const bytes=new TextEncoder().encode(display);
  return {...row,script,translationId:id,titleEdition:title,display,displayBytes:bytes.length,displayHash:await digest(bytes)};
}

// Serialize cache writes and cleanup across open tabs so that an in-progress
// download never loses its font files to another tab removing a saved surah.
export function withFontLock(action){
  if(!navigator.locks)return action();
  return navigator.locks.request("safw-offline-fonts",action);
}
export async function cleanFonts(store){
  if(!navigator.locks)return;
  const used=new Set();
  for(const row of await store.list()){
    if(row.display)for(const font of JSON.parse(row.display).fonts)used.add(font.url);
  }
  const cache=await caches.open("safw-reader-fonts-v1");
  for(const request of await cache.keys())if(!used.has(request.url))await cache.delete(request);
}
