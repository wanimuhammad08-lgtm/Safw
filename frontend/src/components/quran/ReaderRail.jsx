import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Search, X } from "lucide-react";
import { hizbRanges } from "../../lib/hizbRanges";
import { juzData } from "../../lib/juz";
import { digits, matchesChapter, searchKey } from "./search";
import VoiceSearch from "./VoiceSearch";
import { QuranSearch } from "./QuranSearch";
import { NavigationTabs, VerseChapter } from "./ReaderLibrary";

export default function ReaderRail({chapters,chapter,verses,here,go,tab,select,range,mobile,close}) {
  const [surah,choose] = useState(chapter.number);
  const local=surah===chapter.number;
  const verseCount=local?verses.length:chapters[surah-1]?.numberOfAyahs || 0;
  const [query, search] = useState("");
  const list = useRef(null);
  const current = {Surah:chapter.number,Verse:local?here.verse_number:null,Page:here.page_number,Hizb:here.hizb_number,Juz:here.juz_number}[tab];
  useEffect(()=>{
    const view = list.current;
    const active = view?.querySelector("[aria-current=true]");
    if (!active || query) return;
    const top = active.offsetTop;
    if (top < view.scrollTop || top+active.offsetHeight > view.scrollTop+view.clientHeight) {
      view.scrollTop = Math.max(0,top - view.clientHeight*.38);
    }
  },[tab,current,chapters,query,surah]);
  const term = digits(query).toLowerCase();
  const matches = (number,text="") => !term || String(number).startsWith(term) || searchKey(text).includes(searchKey(term));
  const verseMatch = n=>local && tab==="Verse" && term && !/^\d+$/.test(term)
    ? [verses[n-1]?.text_uthmani,...(verses[n-1]?.translations || []).map(t=>t.text)].some(text=>text && searchKey(text).includes(searchKey(term)))
    : matches(n);
  const compact = tab==="Verse";
  return <aside id="quran-navigator" className={"qr-rail"+(mobile?" qr-mobile-rail":"")+(compact?" qr-tab-verse":"")} aria-label="Quran navigator">
    {!mobile && close && <button className="qr-close-rail" aria-label="Close navigator" onClick={close}><X/></button>}
    <NavigationTabs tab={tab} select={t=>{
      select(t); search("");
    }}/>
    <form id="qr-rail-form" onSubmit={e=>e.preventDefault()}>
      <div className="qr-rail-search relative">
        {!compact && <Search/>}<input type="search" style={tab==="Quran"?{paddingRight:34}:undefined} value={query} aria-label={"Search "+tab}
          placeholder={tab==="Quran"?"Search all surahs or enter 2:255":compact?"Verse":"Search "+tab}
          onChange={e=>search(e.target.value)} onKeyDown={e=>{
            if(e.key==="Enter" && tab!=="Quran") {
              e.preventDefault();
              list.current?.querySelector("button,a")?.click();
            }
          }}/>
        {tab==="Quran" && <VoiceSearch value={query} onText={search}/>}
      </div>
    </form>
    {tab==="Quran" ? <QuranSearch term={query} {...{go,range,chapters}} form="qr-rail-form"/> :
    <div className={compact?"qr-verse-split":"qr-nav-results"}>
      {compact && <VerseChapter {...{chapter,chapters}} number={surah} change={s=>{choose(s);search("");}}/>}
    <div ref={list} className={"qr-rail-list"+(compact?" compact":"")} key={tab+surah}>
      {tab==="Surah" && chapters.filter(c=>matchesChapter(c,term)).map(c=>
        <Link key={c.number} aria-current={current===c.number} to={"/quran/"+c.number} onClick={()=>{if(mobile)close();if (chapter.number===c.number) window.scrollTo(0,0);}}>
          <span>{c.number}</span>{c.englishName}
        </Link>)}
      {tab==="Juz" && juzData.filter(j=>matches(j.id,chapters[j.surahs[0]-1]?.englishName || "")).map(j=>
        <button key={j.id} aria-current={current===j.id} onClick={()=>range("juz",j.id)}>
          <span>{j.id}</span>{chapters[j.surahs[0]-1]?.englishName} · {j.surahs[0]}:{j.ayah}
        </button>)}
      {tab==="Hizb" && hizbRanges.map(([s,n],i)=>matches(i+1,chapters[s-1]?.englishName || "") &&
        <button key={i} aria-current={current===i+1} onClick={()=>range("hizb",i+1)}>
          <span>{i+1}</span>{chapters[s-1]?.englishName} · {s}:{n}
        </button>)}
      {(compact || tab==="Page") && Array.from({length:tab==="Page"?604:verseCount},(_,i)=>i+1).filter(verseMatch).map(n=>
        <button key={n} aria-label={"Go to "+tab+" "+n} aria-current={current===n}
          onClick={()=>tab==="Page"?range("page",n):go(surah,n)}>{compact?n:"Page "+n}</button>)}
      <small>{tab==="Surah" && !chapters.length ? "Surah list unavailable" : "No matches"}</small>
    </div></div>}
  </aside>;
}
