import { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, ArrowUpRight, Loader2, PenLine, MessagesSquare, Layers, Network, Library, GraduationCap } from "lucide-react";
import ReadingPlan, { QuranDuas } from "./ReadingPlan";
import ScrollActions from "./ScrollActions";
import { quran } from "../../lib/api";
import { credit, plain } from "./reader";

const tabs = {
  lessons: ["Lessons",GraduationCap], reflections:["Reflections",MessagesSquare],
  study:["Related content",Layers], related:["Related verses",Network],
  ...(process.env.REACT_APP_QIRAAT_ENABLED==="true"?{qiraat:["Qira’at",BookOpen]}:{}), answers:["Answers",BookOpen], hadith:["Hadith",Library],
};

const sourceName = {
  lessons:"Lessons by contributors on QuranReflect.",
  reflections:"Contributors share their personal perspectives on QuranReflect.",
  related:"Connections from Quran Foundation. Translations by Saheeh International.",
  qiraat:"Readings and attributions from Quran Foundation.",
  answers:"Published answers from Quran.com.",
  hadith:"Sahih narrations from al-Bukhari and Muslim linked by Quran Foundation.",
};

function Article({item,kind,go}) {
  const [expanded,set] = useState(false);
  const long = item.body.length > 490;
  // Render provider text as text only. Strip basic Markdown emphasis in Q&A.
  const body = kind==="answers" ? item.body.replace(/\*\*([^*]+)\*\*/g,"$1").replace(/^\s*\\\s*$/gm,"") : item.body;
  const related = kind==="related";
  return <article className="qr-resource">
    {item.author && <div className="qr-flex"><span className="qr-initial" aria-hidden>{Array.from(item.author)[0]}</span>
      <div><strong dir="auto">{item.author}</strong><small>QuranReflect</small></div></div>}
    {related ? <><small>{item.relation}</small><h3>{item.title} · {item.id}{item.end!==item.id && " – "+item.end}</h3>
      {item.end!==item.id && <small>First verse in this passage</small>}
      <div className="qr-quote" dir="rtl" lang="ar">{item.arabic}</div></> :
      item.title && <h3>{item.title}</h3>}
    {kind==="qiraat" && <><div lang="ar" dir="rtl" className="qr-quote">{item.arabic}</div>
      <small>{item.readers.join(" / ")}</small></>}
    {item.grade && <small>{item.grade} · {item.authority}</small>}
    <div dir="auto" className="qr-study-body">{long && !expanded ? body.slice(0,470).replace(/\s+\S*$/,"")+"…" : body}</div>
    {long && <button className="qr-more" aria-expanded={expanded} onClick={()=>set(!expanded)}>{expanded?"Show less":"Read more"}</button>}
    {item.arabic && !related && kind!=="qiraat" && <details><summary>Arabic narration</summary><div lang="ar" dir="rtl" className="qr-quote">{item.arabic}</div></details>}
    {related && <button className="qr-more" onClick={()=>go(...item.id.split(":").map(Number))}>Read {item.id} in Safw <ChevronRight/></button>}
    {item.url && kind!=="qiraat" && <a className="qr-attribution" target="_blank" href={item.url} rel="noreferrer">
      {item.author?"QuranReflect · Post "+item.id:"Sunnah.com · "+item.title}<ArrowUpRight/></a>}
  </article>;
}

function Feed({v,kind,go}) {
  const [items,update] = useState([]);
  const [page,fetchPage] = useState(1);
  const [more,next] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,fail] = useState(false);
  const [attempt,retry] = useState(0);
  const [s,n] = v.verse_key.split(":");
  useEffect(()=>{
    const ac=new AbortController();
    setLoading(true);
    fail(false);
    quran.study(s,n,kind,page,ac.signal).then(result=>{
      if (ac.signal.aborted) return;
      if (result.verse!==v.verse_key || result.kind!==kind || result.source!=="quran-foundation") throw Error();
      update(previous=>[...new Map([...previous,...result.items].map(item=>[item.id,item])).values()]);
      next(result.next);
    }).catch(err=>{if (!ac.signal.aborted) fail(err.response?.status || true);})
      .finally(()=>{if (!ac.signal.aborted) setLoading(false);});
    return ()=>ac.abort();
  },[s,n,v.verse_key,kind,page,attempt]);
  return <>
    <p>{sourceName[kind]}</p>
    {items.map(item=><Article key={item.id} {...{item,kind,go}}/>)}
    {loading ? <div className="qr-flex qr-study-load" role="status"><Loader2 className="animate-spin"/>Loading {tabs[kind][0].toLowerCase()}…</div> :
      kind==="qiraat" && error===403 ? <p role="status">In-app Qira’at requires additional access from Quran Foundation.</p> :
      error ? <div role="alert"><p>Unable to load this resource right now.</p><button className="qr-primary" onClick={()=>retry(a=>a+1)}>Retry</button></div> :
      <>
        {!items.length && <p>No matching {tabs[kind][0].toLowerCase()} for {v.verse_key}{more?" on this page":""}.</p>}
        {more && <button className="qr-primary" onClick={()=>fetchPage(more)}>Load more</button>}
      </>}
  </>;
}

function StudyPath({v,verses,go,chapter,editions,open}) {
  const n=v.verse_number;
  const context=verses.slice(Math.max(0,n-3),n+2).filter(row=>row!==v);
  return <>

    <p>Page {v.page_number} · Juz {v.juz_number} · Hizb {v.hizb_number}
      {v.ruku_number && " · Ruku "+v.ruku_number}{v.sajdah_number && " · Sajdah "+v.sajdah_number}</p>
    <ReadingPlan {...{chapter,verses,editions,n,open}}/>
    <QuranDuas {...{chapter,go}}/>
    <h3>Surrounding verses</h3>
    {context.map(row=><article className="qr-resource" key={row.verse_key}>
      <strong>{row.verse_key}</strong>
      <div dir="rtl" lang="ar" className="qr-quote">{row.text_uthmani}</div>
      {row.translations.map(t=><div key={t.resource_id}>
        <div dir="auto">{plain(t.text)}</div><small>{credit(editions,t.resource_id)}</small>
      </div>)}
      <button className="qr-more" onClick={()=>go(...row.verse_key.split(":").map(Number))}>Read in surah <ChevronRight/></button>
    </article>)}
  </>;
}

export default function VerseStudy({panel,verses,open,go,editions,chapter}) {
  const {kind,n}=panel;
  const v=verses[n-1], tr=v.translations[0];
  return <>
    <ScrollActions tabs label="Study resources">
      {Object.entries(tabs).map(([id,[label,Icon]])=><button key={id} aria-pressed={kind===id} onClick={()=>open(id,n)}><Icon/>{label}</button>)}
    </ScrollActions>
    <div className="qr-scroll">
      <details className="qr-note-verse" open={v.words.length<=9}>
        <summary>Quran {v.verse_key}</summary>
        <div dir="rtl" lang="ar" className="qr-quote">{v.text_uthmani}</div>
        {tr && <><div dir="auto">{plain(tr.text)}</div><small>{credit(editions,tr.resource_id)}</small></>}
      </details>
      {kind==="study" ? <StudyPath {...{v,verses,chapter,editions,go,open}}/> : <Feed key={v.verse_key+kind} {...{v,kind,go}}/>}
    </div>
    <div className="qr-flex qr-bottom">
      <button disabled={n===1} onClick={()=>open(kind,n-1)}><ChevronLeft/>Previous</button>
      {kind!=="study" && <button onClick={()=>open("note",n)}><PenLine/>Note</button>}
      <button disabled={n===verses.length} onClick={()=>open(kind,n+1)}>Next<ChevronRight/></button>
    </div>
  </>;
}
