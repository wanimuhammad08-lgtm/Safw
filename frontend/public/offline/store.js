// Shared by the online manager and the isolated offline document.
const database="safw-public-quran-v1";
export function transaction(mode,operation){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(database,1);
    request.onupgradeneeded=()=>request.result.createObjectStore("packs",{keyPath:"id"});
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction("packs",mode);
      const command=operation(tx.objectStore("packs"));
      tx.oncomplete=()=>{db.close();resolve(command.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
export const list=()=>transaction("readonly",s=>s.getAll());
export const remove=id=>transaction("readwrite",s=>s.delete(id));
export async function verified(row){
  const bytes=new Uint8Array(row.bytesData);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(bytes.length!==row.bytes || hash!==row.sha256)throw Error("File failed verification");
  const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if(data.source!=="quran-foundation" || data.surah!==row.s || data.edition!==(row.english?20:null)
    || !Array.isArray(data.verses) || data.verses.length!==row.count || row.count<1 ||
    data.verses.some(([key,arabic,translation],i)=>key!==row.s+":"+(i+1) || !arabic?.trim() ||
      (row.english && !translation?.trim())))throw Error("Incomplete chapter");
  if(row.script){
    const encoded=new TextEncoder().encode(row.display);
    const sum=await crypto.subtle.digest("SHA-256",encoded);
    const hash=Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,"0")).join("");
    if(hash!==row.displayHash || encoded.length!==row.displayBytes)throw Error("Display verification failed");
    const extra=JSON.parse(row.display);
    if(extra.script!==row.script || extra.id!==row.translationId || extra.title!==row.titleEdition ||
      row.english!==(extra.id===20) || !["v2","naskh","indopak","tajweed"].includes(extra.script) ||
      extra.lines.length!==data.verses.length || extra.lines.some(([key,style,tr],i)=>
       key!==data.verses[i][0] || (extra.id && extra.id!==20 && !tr?.trim()) ||
       (extra.script==="indopak" && !style?.trim()) ||
       (["v2","tajweed"].includes(extra.script) && (!style?.[1]?.trim() || !extra.fonts.some(f=>f.page===style[0])))))
       throw Error("Edition mismatch");
    data.extra=extra;
  }
  return data;
}
export async function save(row,signal){
  await verified(row);
  signal.throwIfAborted();
  return transaction("readwrite",s=>s.put(row));
}

// If another tab removed or replaced a download while we were checking
// for updates, do not undo that action.
export async function replaceCurrent(previous,next){
  if(next)await verified(next);
  return transaction("readwrite",store=>{
    const request=store.get(previous.id);
    request.onsuccess=()=>{
      if(request.result?.sha256!==previous.sha256)return;
      if(next)store.put(next);
      else store.delete(previous.id);
    };
    return request;
  });
}
