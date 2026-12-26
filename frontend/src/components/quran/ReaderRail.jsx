import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { juzData } from "../../lib/juz";
import { qurancom } from "../../lib/qurancom";

const tabs = ["Surah","Verse","Juz","Page"];

export default function ReaderRail({chapters,chapter,verses,here,go,collapse}) {
  const [tab, select] = useState("Surah");
  const [query, search] = useState("");
  const [busy, wait] = useState(false);
  const list = useRef(null);
  const request = useRef(0);
  const current = {Surah:chapter.number,Verse:here.verse_number,Page:here.page_number,Juz:here.juz_number}[tab];
  useEffect(()=>{
    const view = list.current;
    const active = view.querySelector("[aria-current=true]");
    if (!active || query) return;
    const top = active.offsetTop;
    if (top < view.scrollTop || top+active.offsetHeight > view.scrollTop+view.clientHeight) {
      view.scrollTop = Math.max(0,top - view.clientHeight*.38);
    }
  },[tab,current,chapters,query]);
  useEffect(()=>()=>{request.current++;},[]);

  async function showPage(page) {
    const id = ++request.current;
    wait(true);
    try {
      const start = await qurancom.pageStart(page);
      if (request.current===id) go(...start.verse_key.split(":").map(Number));
    } catch { if (request.current===id) toast.error("Could not open this page"); }
    finally { if (request.current===id) wait(false); }
  }
  const term = query.trim().toLowerCase();
  const matches = (number,text="") => !term || String(number).startsWith(term) || text.toLowerCase().includes(term);
  const compact = tab==="Verse" || tab==="Page";
  return <aside className="qr-rail" aria-label="Quran navigator">
    <div className="qr-rail-tabs">
      {tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{
        request.current++; wait(false); if(t!==tab)select(t); search("");
      }}>{t}</button>)}
      <button aria-label="Close Quran navigator" onClick={collapse}><X/></button>
    </div>
    <label className="qr-rail-search">
      <Search/><input type="search" value={query} aria-label={"Search "+tab} placeholder={"Search "+tab}
        onChange={e=>search(e.target.value)}
        onKeyDown={e=>{if(e.key==="Enter") list.current.querySelector("button,a")?.click();}}/>
    </label>
    <div ref={list} className={"qr-rail-list"+(compact?" compact":"")} key={tab}>
      {tab==="Surah" && chapters.filter(c=>matches(c.number,[c.englishName,c.englishNameTranslation,c.name].join(" "))).map(c=>
        <Link key={c.number} aria-current={current===c.number} to={"/quran/"+c.number} onClick={()=>{if (chapter.number===c.number) window.scrollTo(0,0);}}>
          <span>{c.number}</span>{c.englishName}
        </Link>)}
      {tab==="Juz" && juzData.filter(j=>matches(j.id,chapters[j.surahs[0]-1]?.englishName || "")).map(j=>
        <button key={j.id} aria-current={current===j.id} onClick={()=>go(j.surahs[0],j.ayah)}>
          <span>{j.id}</span>{chapters[j.surahs[0]-1]?.englishName} · {j.surahs[0]}:{j.ayah}
        </button>)}
      {compact && Array.from({length:tab==="Page"?604:verses.length},(_,i)=>i+1).filter(n=>matches(n)).map(n=>
        <button key={n} aria-label={"Go to "+tab+" "+n} disabled={busy} aria-current={current===n}
          onClick={()=>tab==="Page"?showPage(n):go(chapter.number,n)}>{n}</button>)}
      <small>{tab==="Surah" && !chapters.length ? "Surah list unavailable" : "No matches"}</small>
    </div>
  </aside>;
}
