import { useEffect, useRef, useState } from "react";
import { Bookmark, ChevronDown, ChevronRight, Pin, X } from "lucide-react";
import { toast } from "sonner";
import { quran } from "../../lib/api";
import { translationItem } from "./translationGroups";
import { qurancom } from "../../lib/qurancom";
import { useAuth } from "../../context/AuthContext";
import { privateHeaders } from "../../lib/privateHeaders";
import { credit, plain } from "./reader";

export function Places({chapter,chapters,verses,panel,go,close}) {
  const {session}=useAuth();
  const [places,set]=useState(null);
  const [saving,busy]=useState(false);
  const [attempt,retry]=useState(0);
  const [expanded,expand]=useState(false);
  const [editing,edit]=useState(false);
  const v=verses[panel.n-1];
  useEffect(()=>{
    let live=true;
    (async()=>{
      try {
        const result=await quran.places(privateHeaders(session));
        if(live) set(Array.isArray(result) && result.length===3 ? result : false);
      } catch {if(live) set(false);}
    })();
    return ()=>{live=false;};
  },[session,attempt]);
  async function put(slot,clear=false) {
    busy(true);
    try {
      const key=await quran.place(slot+1,clear?null:{surah:chapter.number,ayah:panel.n},privateHeaders(session));
      set(old=>old.map((item,i)=>slot===i?key:item));
      toast.success(clear?"Reading bookmark cleared":"Reading bookmark updated",{id:"reading-place"});
    } catch {toast.error("Unable to save. Please try again.");}
    finally {busy(false);}
  }
  if(places===false) return <button onClick={()=>{set(null);retry(a=>a+1);}}>Reading bookmarks unavailable · Retry</button>;
  if(!places) return <p role="status">Loading bookmarks…</p>;
  const here=places.indexOf(v.verse_key);
  const first=here<0?0:here;
  return <>
    <div className="qr-places-list">
      {(expanded?[0,1,2]:[first]).map(i=>{
        const key=places[i];
        const [s,n]=key?key.split(":").map(Number):[];
        const label="Reading Bookmark "+(i+1);
        const placed=key===v.verse_key;
        return <div key={i} className="qr-place-row" data-slot={i}>
          <button className="qr-place-main" disabled={saving || (!key && editing)}
            aria-pressed={placed} onClick={()=>key?go(s,n):put(i)}>
            <Bookmark fill={placed?"currentColor":"none"}/>
            <span><strong>{label}</strong>
              <small>{placed?"Placed here · "+key:key?(chapters[s-1]?.englishName || "Surah "+s)+" · "+key:"Not placed – tap to set here"}</small>
            </span>
          </button>
          {i===(expanded?0:first) && <button aria-label="All reading bookmarks" className="qr-place-toggle" aria-expanded={expanded}
            onClick={()=>{expand(!expanded);edit(false);}}><ChevronDown/></button>}
          {key && editing && <div className="qr-place-edit">
            {!placed && <button disabled={saving} onClick={()=>put(i)}>Move to {v.verse_key}</button>}
            <button disabled={saving} aria-label={"Clear "+label} onClick={()=>put(i,true)}>Clear</button>
          </div>}
        </div>;
      })}
    </div>
    {expanded && <button className="qr-place-manage" aria-pressed={editing} disabled={saving}
      onClick={()=>edit(!editing)}>{editing?"Finish editing":"Edit Bookmarks"}</button>}
    <div className="qr-bottom"><button className="qr-primary" disabled={saving} onClick={close}>Done</button></div>
  </>;
}

const tabs = ["Surah","Verse","Juz","Page","Hizb","Quran"];

export function NavigationTabs({tab,select}) {
  return <div role="group" aria-label="Navigation" className="qr-rail-tabs">
    {tabs.map(t=><button key={t} type="button" aria-pressed={tab===t} onClick={()=>select(t)}>{t}</button>)}
  </div>;
}

export function VerseChapter({chapters,chapter,number,change}) {
  const [term,search]=useState("");
  const list=useRef(null);
  useEffect(()=>{
    const el=list.current.querySelector("[aria-pressed=true]");
    if(el && !term) list.current.scrollTop=Math.max(0,el.offsetTop-60);
  },[number,term,chapters]);
  return <div className="qr-verse-chapter">
    <input type="search" placeholder="Search Surah" aria-label="Surah for verse" value={term} onChange={e=>search(e.target.value)}/>
    <div ref={list} className="qr-rail-list">
      {(chapters.length?chapters:[chapter]).filter(c=>[c.number,c.englishName,c.name].join(" ").toLowerCase().includes(term.trim().toLowerCase()))
        .map(c=><button key={c.number} aria-pressed={number===c.number} onClick={()=>change(c.number)}><span>{c.number}</span>{c.englishName}</button>)}
      <small>No matching surahs</small>
    </div>
  </div>;
}

export function QuranSearch({term,go,chapters,form="qr-navigation"}) {
  const [query,submit]=useState("");
  const [page,select]=useState(1);
  const [data,set]=useState(null);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    set(null);
    if(!query) return;
    const ac=new AbortController();
    qurancom.search(query,page,ac.signal).then(result=>{
      if(!ac.signal.aborted) set(result);
    }).catch(()=>{if(!ac.signal.aborted)set(false);});
    return ()=>ac.abort();
  },[query,page,attempt]);
  const target=term.trim().match(/^([1-9]\d{0,2}):([1-9]\d{0,2})$/);
  function run(){
    if(target) {
      const s=+target[1],n=+target[2];
      if(n<=chapters[s-1]?.numberOfAyahs) go(s,n);
      else toast.error("Check the surah and verse numbers");
      return;
    }
    select(1);submit(term.trim());retry(a=>a+1);
  }
  return <>
    <button className="qr-primary" type="submit" form={form} disabled={!term.trim()} onClick={e=>{e.preventDefault();run();}}>
      {target?"Go to "+term:"Search the Quran"}
    </button>
    {query && query===term.trim() && <div key={page} className="qr-scroll qr-list">
      {data===null ? <p role="status">Searching…</p> : !data ? <p role="alert">Search unavailable. Try again.</p> : <>
        <p role="status">{data.total_results} results · Quran Foundation</p>
        {data.results.map(r=>{
          const [s,n]=r.verse_key.split(":").map(Number);
          const t=r.translations?.find(item=>item.name && item.text);
          return <button className="qr-saved-item" key={r.verse_key} onClick={()=>go(s,n)}>
            <span><b>{chapters[s-1]?.englishName} · {r.verse_key}</b>
              <span dir="rtl" lang="ar">{plain(r.text)}</span>
              {t && <small dir="auto">{plain(t.text)} — {t.name}</small>}
            </span><ChevronRight/>
          </button>;
        })}
        {data.total_pages>1 && <div className="qr-flex qr-bottom">
          <button disabled={page<=1} onClick={()=>select(page-1)}>Previous</button>
          <small>{page} / {data.total_pages}</small>
          <button disabled={page>=data.total_pages} onClick={()=>select(page+1)}>Next</button>
        </div>}
      </>}
    </div>}
  </>;
}

function CompareVerse({id,local,editions,ids,go,remove,chapters}) {
  const [row,set]=useState(null);
  const [attempt,retry]=useState(0);
  const [s,n]=id.split(":").map(Number);
  useEffect(()=>{
    if(local) return;
    const ac=new AbortController();
    set(null);
    qurancom.verse(id,ids,ac.signal).then(v=>{
      if(v?.verse_key!==id || !v.text_uthmani) throw Error();
      if(!ac.signal.aborted)set(v);
    }).catch(()=>{if(!ac.signal.aborted)set(false);});
    return ()=>ac.abort();
  },[id,ids,local,attempt]);
  const verse=local || row;
  return <article className="qr-slot">
    <div className="qr-flex">
      <button onClick={()=>go(s,n)}>{chapters[s-1]?.englishName} · {id}<ChevronRight/></button>
      <div className="grow"/>
      {remove && <button aria-label={"Unpin "+id} onClick={remove}><X/></button>}
    </div>
    {verse===false ? <button onClick={()=>retry(a=>a+1)}>Verse unavailable · Retry</button> :
      !verse ? <p role="status">Loading verse…</p> : <>
        <div className="qr-quote" dir="rtl" lang="ar">{verse.text_uthmani}</div>
        {ids.map(i=>{
          const t=translationItem(verse,i);
          return <div key={i} className="qr-trans"><div dir="auto">{t?plain(t.text):"Translation unavailable"}</div><small>{credit(editions,i)}{i===1014 && verse.muyassar && " · "+verse.muyassar.label}</small></div>;
        })}
      </>}
  </article>;
}

export function Compare({panel,verses,chapters,chapter,pinned,pin,editions,prefs,go}) {
  const [s,setS]=useState(chapter.number), [n,setN]=useState(panel.n);
  const key=s+":"+n, here=verses[panel.n-1].verse_key;
  const items=pinned.includes(here)?pinned:[here,...pinned];
  const count=chapters[s-1]?.numberOfAyahs || verses.length;
  return <>
    <div className="qr-flex qr-selectors">
      <select aria-label="Compare surah" value={s} onChange={e=>{setS(+e.target.value);setN(1);}}>
        {chapters.map(c=><option key={c.number} value={c.number}>{c.number+". "+c.englishName}</option>)}
      </select>
      <select aria-label="Compare verse" value={n} onChange={e=>setN(+e.target.value)}>
        {Array.from({length:count},(_,i)=><option key={i+1}>{i+1}</option>)}
      </select>
      <button className="qr-primary" disabled={pinned.includes(key) || pinned.length>=6} onClick={()=>pin([...pinned,key])}><Pin/>Pin</button>
    </div>
    <small>Pin up to six verses across surahs in this tab. The current verse stays in view.</small>
    <div className="qr-scroll">
      {items.map(id=><CompareVerse key={id} {...{id,editions,go,chapters}} ids={prefs.translations}
        local={id.split(":")[0]===String(chapter.number)?verses[+id.split(":")[1]-1]:null}
        remove={pinned.includes(id)?()=>pin(pinned.filter(k=>k!==id)):null}/>)}
    </div>
    {pinned.length>0 && <button onClick={()=>pin([])}>Clear pins</button>}
  </>;
}
