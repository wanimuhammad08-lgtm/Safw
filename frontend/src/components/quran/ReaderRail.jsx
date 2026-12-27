import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { hizbRanges } from "../../lib/hizbRanges";
import { juzData } from "../../lib/juz";
import { qurancom } from "../../lib/qurancom";

import { NavigationTabs, QuranSearch, SavedLinks } from "./ReaderLibrary";

export default function ReaderRail({chapters,chapter,verses,here,go,tab,select,notes,saved,open,noteStore}) {
  const [query, search] = useState("");
  const [busy, wait] = useState(false);
  const list = useRef(null);
  const request = useRef(0);
  const current = {Surah:chapter.number,Verse:here.verse_number,Page:here.page_number,Hizb:here.hizb_number,Juz:here.juz_number}[tab];
  useEffect(()=>{
    const view = list.current;
    const active = view?.querySelector("[aria-current=true]");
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
  const verseMatch = n=>tab==="Verse" && term && !/^\d+$/.test(term)
    ? [verses[n-1]?.text_uthmani,...(verses[n-1]?.translations || []).map(t=>t.text)].join(" ").toLowerCase().includes(term)
    : matches(n);
  const compact = tab==="Verse" || tab==="Page";
  return <aside id="quran-navigator" className="qr-rail" aria-label="Quran navigator">
    <NavigationTabs tab={tab} select={t=>{
      request.current++; wait(false); select(t); search("");
    }}/>
    <form id="qr-rail-form" onSubmit={e=>e.preventDefault()}>
      <label className="qr-rail-search">
        <Search/><input type="search" value={query} aria-label={"Search "+tab}
          placeholder={tab==="Quran"?"Search all surahs or enter 2:255":tab==="Saved"?"Search notes and bookmarks":"Search "+tab}
          onChange={e=>search(e.target.value)} onKeyDown={e=>{
            if(e.key==="Enter" && tab!=="Quran") {
              e.preventDefault();
              list.current?.querySelector("button,a")?.click();
            }
          }}/>
      </label>
    </form>
    {tab==="Quran" ? <QuranSearch term={query} {...{go,chapters}} form="qr-rail-form"/> :
      tab==="Saved" ? <div className="qr-scroll qr-list" ref={list}>
        <SavedLinks term={query} {...{chapters,chapter,verses,notes,saved,open,go,noteStore}}/>
      </div> :
    <div ref={list} className={"qr-rail-list"+(compact?" compact":"")} key={tab}>
      {tab==="Surah" && chapters.filter(c=>matches(c.number,[c.englishName,c.englishNameTranslation,c.name].join(" "))).map(c=>
        <Link key={c.number} aria-current={current===c.number} to={"/quran/"+c.number} onClick={()=>{if (chapter.number===c.number) window.scrollTo(0,0);}}>
          <span>{c.number}</span>{c.englishName}
        </Link>)}
      {tab==="Juz" && juzData.filter(j=>matches(j.id,chapters[j.surahs[0]-1]?.englishName || "")).map(j=>
        <button key={j.id} aria-current={current===j.id} onClick={()=>go(j.surahs[0],j.ayah)}>
          <span>{j.id}</span>{chapters[j.surahs[0]-1]?.englishName} · {j.surahs[0]}:{j.ayah}
        </button>)}
      {tab==="Hizb" && hizbRanges.map(([s,n],i)=>matches(i+1,chapters[s-1]?.englishName || "") &&
        <button key={i} aria-current={current===i+1} onClick={()=>go(s,n)}>
          <span>{i+1}</span>{chapters[s-1]?.englishName} · {s}:{n}
        </button>)}
      {compact && Array.from({length:tab==="Page"?604:verses.length},(_,i)=>i+1).filter(verseMatch).map(n=>
        <button key={n} aria-label={"Go to "+tab+" "+n} disabled={busy} aria-current={current===n}
          onClick={()=>tab==="Page"?showPage(n):go(chapter.number,n)}>{n}</button>)}
      <small>{tab==="Surah" && !chapters.length ? "Surah list unavailable" : "No matches"}</small>
    </div>}
  </aside>;
}
