import { useEffect, useState } from "react";
import { BookOpen, ChevronRight, ArrowUpRight, Loader2, MessagesSquare, Layers, Network, Book, Lightbulb, GraduationCap } from "lucide-react";
import ReadingPlan, { QuranDuas } from "./ReadingPlan";
import { quran } from "../../lib/api";
import { credit, plain } from "./reader";

export const studyTabs = {
  tafsir:["Tafsir",BookOpen],
  lessons: ["Lessons",GraduationCap], reflections:["Reflections",MessagesSquare],
  answers:["Answers",Lightbulb], hadith:["Hadith",Book],
  related:["Related verses",Network], study:["Related content",Layers],
};

const sourceName = {
  lessons:"Lessons by contributors on QuranReflect.",
  reflections:"Contributors share their personal perspectives on QuranReflect.",
  related:"Connections from Quran Foundation. Translations by Saheeh International.",
  answers:"Published answers from Quran.com.",
  hadith:"Sahih narrations from al-Bukhari and Muslim linked by Quran Foundation.",
};

// Only support the provider's inline emphasis. All text stays escaped by React.
function AnswerText({text}) {
  return text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g).map((part,i)=>{
    if(i%2===0) return part;
    return part.startsWith("**") ? <strong key={i}>{part.slice(2,-2)}</strong> :
      <em key={i}>{part.slice(1,-1)}</em>;
  });
}

function Article({item,kind,go}) {
  const [expanded,set] = useState(false);
  const long = item.body.length > 490;
  const body = kind==="answers" ? item.body.replace(/^[ \t]*\\[ \t]*$/gm,"") : item.body;
  const related = kind==="related";
  if(kind==="answers" && item.title) return <details className="qr-answer">
    <summary><span dir="auto"><AnswerText text={item.title}/></span><ChevronRight/></summary>
    <div className="qr-study-body" dir="auto"><AnswerText text={body}/></div>
  </details>;
  return <article className="qr-resource">
    {item.author && <div className="qr-flex"><span className="qr-initial" aria-hidden>{Array.from(item.author)[0]}</span>
      <div><strong dir="auto">{item.author}</strong><small>QuranReflect</small></div></div>}
    {related ? <><button className="qr-more qr-go-verse" onClick={()=>go(...item.id.split(":").map(Number))}>Go to verse <ChevronRight/></button><small>{item.relation}</small><h3>{item.title} · {item.id}{item.end!==item.id && " – "+item.end}</h3>
      {item.end!==item.id && <small>First verse in this passage</small>}
      <div className="qr-quote" dir="rtl" lang="ar">{item.arabic}</div></> :
      item.title && <h3>{item.title}</h3>}
    {item.grade && <small>{item.grade} · {item.authority}</small>}
    <div dir="auto" className="qr-study-body">{long && !expanded ? body.slice(0,470).replace(/\s+\S*$/,"")+"…" : body}</div>
    {long && <button className="qr-more" aria-expanded={expanded} onClick={()=>set(!expanded)}>{expanded?"Show less":"Read more"}</button>}
    {item.arabic && !related && <details><summary>Arabic narration</summary><div lang="ar" dir="rtl" className="qr-quote">{item.arabic}</div></details>}
    {item.url && <a className="qr-attribution" target="_blank" href={item.url} rel="noreferrer">
      {item.author?"QuranReflect · Post "+item.id:"Sunnah.com · "+item.title}<ArrowUpRight/></a>}
  </article>;
}

function Feed({v,kind,go}) {
  const [relation,filter]=useState("");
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
  const relations=kind==="related"?[...new Set(items.map(i=>i.relation).filter(Boolean))]:[];
  return <>
    <p>{sourceName[kind]}</p>
    {relations.length>1 && <select aria-label="Filter related verses" value={relation} onChange={e=>filter(e.target.value)}>
      <option value="">All connections</option>{relations.map(name=><option key={name}>{name}</option>)}
    </select>}
    {items.filter(item=>!relation || item.relation===relation).map(item=><Article key={item.id} {...{item,kind,go}}/>)}
    {loading ? <div className="qr-flex qr-study-load" role="status"><Loader2 className="animate-spin"/>Loading {studyTabs[kind][0].toLowerCase()}…</div> :
      error ? <div role="alert"><p>Unable to load this resource right now.</p><button className="qr-primary" onClick={()=>retry(a=>a+1)}>Retry</button></div> :
      <>
        {!items.length && <p>No matching {studyTabs[kind][0].toLowerCase()} for {v.verse_key}{more?" on this page":""}.</p>}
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
  const v=verses[n-1];
  return kind==="study" ? <StudyPath {...{v,verses,chapter,editions,go,open}}/> :
    <Feed key={v.verse_key+kind} {...{v,kind,go}}/>;
}
