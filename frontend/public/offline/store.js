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
