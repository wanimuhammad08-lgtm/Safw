import {useEffect,useRef,useState} from "react";
import {Download,Trash2} from "lucide-react";
import {API} from "../../lib/api";
import {useResource,downloadBatch} from "./library";

import {editions,scripts} from "./digital";
import {stylePack,withFontLock,cleanFonts} from "./downloadStyle";

import {prepare} from "./offlineReady";
const storePath="/offline/store.js?v=6";
const storage=()=>import(/* @vite-ignore */storePath);
const size=b=>(b<1024*1024?Math.ceil(b/1024)+" KB":(b/1024/1024).toFixed(1)+" MB");
const key=(s,script,id)=>[s,script,id].join("-");
function describe(row){
  if(!row.script)return row.english?"Naskh · Saheeh International":"Naskh · Arabic";
  return [scripts[row.script],row.titleEdition].filter(Boolean).join(" · ");
}

export default function Downloads(){
  const [edition,toggle]=useState(20);
  const [script,setScript]=useState("v2");
  const english=edition===20;
  const [saved,save]=useState([]);
  const [filter,setFilter]=useState("");
  const [selected,choose]=useState([]);
  const [message,report]=useState("");
  const [busy,busySet]=useState(false);
  const pending=useRef(null);
  const [ready,setReady]=useState("checking");
  useEffect(()=>{
    let live=true;
    prepare().then(()=>{if(live)setReady("ready");},()=>{if(live)setReady("error");});
    return ()=>{live=false;};
  },[]);
  async function openReader(event){
    if(ready==="ready")return;
    event.preventDefault();
    const target=event.currentTarget.href;
    setReady("checking");
    try{await prepare();window.location.assign(target);}
    catch{setReady("error");}
  }
  const {data,error,retry}=useResource("packs?english="+english);
  const chapters=data?.chapters || [];
  const queue=chapters.filter(row=>selected.includes(row.s));
  const bytes=queue.reduce((sum,x)=>sum+x.bytes,0);
  const fonts=new Map(saved.flatMap(row=>row.fonts||[]).map(font=>[font.url,font.bytes||0]));
  const total=saved.reduce((sum,x)=>sum+x.bytes+(x.displayBytes||0),0)+Array.from(fonts.values()).reduce((a,b)=>a+b,0);
  const visible=saved.filter(x=>(x.s+". "+x.title).toLowerCase().includes(filter.toLowerCase().trim()));
  async function refresh(){
    const store=await storage();
    const rows=await store.list();
    const verified=await Promise.all(rows.map(async row=>{
      const summary={...row};
      delete summary.bytesData;delete summary.display;
      try{const data=await store.verified(row);return {...summary,fonts:data.extra?.fonts};}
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
        await withFontLock(async()=>{
          for(const row of await store.list())if(row.english===english && (row.translationId??(row.english?20:0))===edition)await store.remove(row.id);
          await cleanFonts(store);
        });
        await refresh();
        report("The provider withdrew this edition. Its saved copies have been removed.");
      }).catch(()=>report("This edition has been withdrawn. Please remove saved copies."));
    }
  },[error,english,edition]);
  async function download(){
    const controller=new AbortController();
    pending.current=controller;
    busySet(true);
    let completed=0;
    try{
      report("Preparing the offline reader…");
      const estimate=await navigator.storage?.estimate?.();
      if(estimate?.quota && estimate.quota-estimate.usage<bytes+200000)throw new DOMException("Storage full","QuotaExceededError");
      await prepare();setReady("ready");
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
          const base={...row,id:key(row.s,script,edition),english,bytesData,verifiedAt:Date.now(),
            origin:new URL(API,window.location.href).origin};
          await store.verified(base);
          await withFontLock(async()=>{
            controller.signal.throwIfAborted();
            const download=await stylePack(base,script,edition,controller.signal,report);
            await store.save(download,controller.signal);
          });
          completed++;
          choose(list=>list.filter(s=>s!==row.s));
        }
      }
      report(completed+" verified "+(completed===1?"surah":"surahs")+" saved. Bookmark the offline reader.");
    }catch(e){
      report(e.name==="AbortError"?"Stopped. Completed surahs remain available.":e.name==="QuotaExceededError"?
        "Not enough storage. Remove a download and try again.":"Couldn’t verify the download. Refresh the list and retry.");
    }finally{
      await storage().then(store=>withFontLock(()=>cleanFonts(store))).catch(()=>{});
      pending.current=null;
      busySet(false);
      await refresh().catch(()=>report("Check browser storage permissions."));
    }
  }
  return <>
    <div className="qp-banner">
      <p>Choose a script and translation for each download. Save another edition to switch translations offline. Audio and footnotes require an internet connection.</p>
      <a className="qp-primary" onClick={openReader} href="/offline/index.html">Open offline reader →</a>
      {ready==="checking" && <small role="status">Checking the offline reader…</small>}
      {ready==="error" && <p role="alert">The offline reader couldn’t update. Reconnect and try opening it again. Your saved surahs are unchanged.</p>}
      <p>Save that page as a bookmark before disconnecting. Clearing site data removes downloads.</p>
    </div>
    <h3>On this device · {saved.length} {saved.length===1?"download":"downloads"} · about {size(total)}</h3>
    {saved.length>5 && <input type="search" aria-label="Filter saved surahs" placeholder="Find a saved surah" value={filter} onChange={e=>setFilter(e.target.value)}/>}
    <div className="ql-saved">
    {!visible.length && saved.length>0 && <p>No saved surahs match.</p>}
    {visible.map(row=>{
      const changed=row.english===english && data && chapters.find(c=>c.s===row.s)?.sha256!==row.sha256;
      return <div className="qp-row" key={row.id}>
        <div>{row.broken?<strong>Verification failed · {row.title}</strong>:<a className="qp-link" onClick={openReader} aria-label={row.s+". "+row.title+" · "+describe(row)} href={"/offline/index.html?id="+encodeURIComponent(row.id)}>{row.s}. {row.title} →</a>}
        <small>{describe(row)} · {size(row.bytes+(row.displayBytes||0))} text{row.verifiedAt?" · Saved "+new Date(row.verifiedAt).toLocaleDateString():""}{changed?" · Update available":""}</small></div>
        <button disabled={busy} aria-label={"Remove "+row.title+(" "+describe(row))} onClick={async()=>{
          try{
            const store=await storage();
            await withFontLock(async()=>{await store.remove(row.id);await cleanFonts(store);});
            await refresh();report("Download removed.");
          }
          catch{report("Couldn’t remove the download.");}
        }}><Trash2/></button></div>;
    })}
    </div>
    <div className="sg-pick sg-options">
      <label>Arabic script<select disabled={busy} value={script} onChange={e=>{setScript(e.target.value);report("");}}>
        {Object.entries(scripts).map(([id,title])=><option key={id} value={id}>{title}</option>)}
      </select></label>
      <label>Translation<select disabled={busy} value={edition} onChange={e=>{toggle(Number(e.target.value));report("");}}>
        <option value={0}>Arabic only</option><option value={20}>English · Saheeh International</option>
        {editions.map(([id,title])=><option key={id} value={id}>{title}</option>)}
      </select></label>
    </div>
    <small>Sizes show the base text. Page fonts and additional translations use extra storage. Naskh uses the least space.</small>
    <div className="qp-actions">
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
    <p>Quran Foundation · Quran.com · Personal reading on this device</p>
  </>;
}
