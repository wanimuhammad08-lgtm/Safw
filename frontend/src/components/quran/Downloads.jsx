import {useEffect,useRef,useState} from "react";
import {Download,Trash2} from "lucide-react";
import {API} from "../../lib/api";
import {useResource,downloadBatch} from "./library";

const storePath="/offline/store.js";
const storage=()=>import(/* @vite-ignore */storePath);
const size=b=>(b<1024*1024?Math.ceil(b/1024)+" KB":(b/1024/1024).toFixed(1)+" MB");
const key=(s,en)=>String(s)+(en?"-en":"-ar");

async function prepare(){
  if(!navigator.serviceWorker || !window.isSecureContext || !window.indexedDB || !crypto.subtle)throw Error();
  const worker=await navigator.serviceWorker.register("/quran-worker.js",{scope:"/offline/"});
  const next=worker.installing || worker.waiting || worker.active;
  if(!next)throw Error();
  if(next.state!=="activated")await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error()),45000);
    next.addEventListener("statechange",()=>{
      if(["activated","redundant"].includes(next.state)){
        clearTimeout(timer);
        if(next.state==="activated")resolve();else reject(Error());
      }
    });
  });
  for(const path of ["/offline/naskh.woff2","/offline/reader.js",storePath,"/offline/index.html","/offline/reader.css"]){
    const file=await caches.match(path);
    if(!file || !file.ok) throw Error();
  }
}

export default function Downloads(){
  const [english,toggle]=useState(false);
  const [saved,save]=useState([]);
  const [filter,setFilter]=useState("");
  const [selected,choose]=useState([]);
  const [message,report]=useState("");
  const [busy,busySet]=useState(false);
  const pending=useRef(null);
  const {data,error,retry}=useResource("packs?english="+english);
  const chapters=data?.chapters || [];
  const queue=chapters.filter(row=>selected.includes(row.s));
  const bytes=queue.reduce((sum,x)=>sum+x.bytes,0);
  const total=saved.reduce((sum,x)=>sum+x.bytes,0);
  const visible=saved.filter(x=>(x.s+". "+x.title).toLowerCase().includes(filter.toLowerCase().trim()));
  async function refresh(){
    const store=await storage();
    const rows=await store.list();
    const verified=await Promise.all(rows.map(async row=>{
      const summary={...row};
      delete summary.bytesData;
      try{await store.verified(row);return summary;}
      catch{return {...summary,broken:true};}
    }));
    save(verified.sort((a,b)=>a.s-b.s));
  }
  useEffect(()=>{
    refresh().catch(()=>report("Storage is unavailable on this browser."));
    return ()=>pending.current?.abort();
  },[]);
  useEffect(()=>{
    if(error?.status===410){
      storage().then(async store=>{
        for(const row of await store.list())if(!english || row.english)await store.remove(row.id);
        await refresh();
        report("The provider withdrew this edition. Its saved copies have been removed.");
      }).catch(()=>report("This edition has been withdrawn. Please remove saved copies."));
    }
  },[error,english]);
  async function download(){
    const controller=new AbortController();
    pending.current=controller;
    busySet(true);
    let completed=0;
    try{
      report("Preparing the offline reader…");
      const estimate=await navigator.storage?.estimate?.();
      if(estimate?.quota && estimate.quota-estimate.usage<bytes+200000)throw new DOMException("Storage full","QuotaExceededError");
      await prepare();
      const store=await storage();
      for(let i=0;i<queue.length;i+=10){
        const group=queue.slice(i,i+10);
        report("Downloading "+(i+1)+"–"+(i+group.length)+" of "+queue.length);
        const batch=await downloadBatch("pack-batch?ids="+group.map(x=>x.s).join(",")+"&english="+english,
          controller.signal,()=>report("Connection interrupted. Retrying this batch once…"));
        if(batch.byteLength!==group.reduce((sum,x)=>sum+x.bytes,0))throw Error();
        let offset=0;
        for(const row of group){
          report("Verifying "+row.title+" · "+(completed+1)+" of "+queue.length);
          const bytesData=batch.slice(offset,offset+row.bytes);
          offset+=row.bytes;
          await store.save({...row,id:key(row.s,english),english,bytesData,verifiedAt:Date.now(),
            origin:new URL(API,window.location.href).origin},controller.signal);
          completed++;
          choose(list=>list.filter(s=>s!==row.s));
        }
      }
      report(completed+" verified "+(completed===1?"surah":"surahs")+" saved. Bookmark the offline reader.");
    }catch(e){
      report(e.name==="AbortError"?"Stopped. Completed surahs remain available.":e.name==="QuotaExceededError"?
        "Not enough storage. Remove a download and try again.":"Couldn’t verify the download. Refresh the list and retry.");
    }finally{
      pending.current=null;
      busySet(false);
      await refresh().catch(()=>report("Check browser storage permissions."));
    }
  }
  return <>
    <div className="qp-banner">
      <h2>Offline Quran</h2>
      <p>Uthmani Arabic with optional Saheeh International. Text only, without audio or translation footnotes. Downloads stay in this browser.</p>
      <a className="qp-primary" href="/offline/index.html">Open offline reader →</a>
      <p>Save that page as a bookmark before disconnecting. Clearing site data removes downloads.</p>
    </div>
    <h3>On this device · {saved.length} {saved.length===1?"download":"downloads"} · {size(total)}</h3>
    {saved.length>5 && <input type="search" aria-label="Filter saved surahs" placeholder="Find a saved surah" value={filter} onChange={e=>setFilter(e.target.value)}/>}
    <div className="ql-saved">
    {!visible.length && saved.length>0 && <p>No saved surahs match.</p>}
    {visible.map(row=>{
      const changed=row.english===english && data && chapters.find(c=>c.s===row.s)?.sha256!==row.sha256;
      return <div className="qp-row" key={row.id}>
        <div>{row.broken?<strong>Verification failed · {row.title}</strong>:<a className="qp-link" href={"/offline/index.html?id="+row.id}>{row.s}. {row.title} →</a>}
        <small>{row.english?"Arabic + English":"Arabic"} · {size(row.bytes)}{row.verifiedAt?" · Saved "+new Date(row.verifiedAt).toLocaleDateString():""}{changed?" · Update available":""}</small></div>
        <button disabled={busy} aria-label={"Remove "+row.title+(row.english?" and English":" Arabic")} onClick={async()=>{
          try{await (await storage()).remove(row.id);await refresh();report("Download removed.");}
          catch{report("Couldn’t remove the download.");}
        }}><Trash2/></button></div>;
    })}
    </div>
    <div className="qp-actions">
      <button disabled={busy} aria-pressed={!english} onClick={()=>toggle(false)}>Arabic</button>
      <button disabled={busy} aria-pressed={english} onClick={()=>toggle(true)}>Arabic + English</button>
      {data && <button disabled={busy} onClick={()=>choose(selected.length===chapters.length?[]:chapters.map(c=>c.s))}>{selected.length===chapters.length?"Clear selection":"Select all"}</button>}
    </div>
    {error?<button className="qp-primary" onClick={retry}>Retry catalog</button>:!data?<p role="status">Checking available editions…</p>:
      <div className="ql-downloads">{chapters.map(c=><label key={c.s}>
        <input type="checkbox" checked={selected.includes(c.s)} disabled={busy}
          onChange={e=>choose(e.target.checked?[...selected,c.s]:selected.filter(n=>n!==c.s))}/>
        {c.s}. {c.title} <small>{size(c.bytes)}</small></label>)}</div>}
    <div className="qp-actions">
      {busy?<button onClick={()=>pending.current?.abort()}>Cancel download</button>:
        <button className="qp-primary" disabled={!queue.length} onClick={download}><Download/> Download {queue.length || ""} · {size(bytes)}</button>}
      {!busy && message && <button onClick={retry}>Refresh list</button>}
    </div>
    <p role="status">{message}</p>
    <p>Quran Foundation · Content Sync · Personal reading on this device</p>
  </>;
}
