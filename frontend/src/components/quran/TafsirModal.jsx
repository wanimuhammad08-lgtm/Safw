import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { qurancom } from "../../lib/qurancom";
import { credit, plain } from "./reader";

// Render provider headings and paragraphs as React text only. Never insert
// remote HTML or allow it to load images, scripts or third-party frames.
function Article({html,size}) {
  const blocks=useMemo(()=>html.split(/(<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>)/gi)
    .flatMap((block,i)=>plain(block).split(/\n+/).filter(Boolean)
      .map(body=>({heading:i%2===1,body}))),[html]);
  return <div className="qr-prose" style={{fontSize:size}}>
    {blocks.filter(b=>b.heading).length>2 && <select aria-label="Jump to section" defaultValue="" onChange={e=>{
      document.getElementById("qr-section-"+e.target.value)?.scrollIntoView({block:"start"});
    }}>
      <option disabled value="">Jump to section</option>
      {blocks.map(({heading,body},i)=>heading && <option key={i} value={i}>{body}</option>)}
    </select>}
    {blocks.map(({heading,body},i)=>heading?<h3 key={i} id={"qr-section-"+i} dir="auto">{body}</h3>:<p key={i} dir="auto">{body}</p>)}
  </div>;
}

export default function TafsirModal({ panel, prefs, save, verses, tafsirs, editions, chapter, open }) {
  const { kind, n, id, edition } = panel;
  const v = verses[n-1];
  const [response, set] = useState(null);
  const result = response?.edition === prefs.tafsir ? response.value : null;
  const [size, resize] = useState(prefs.translationSize);
  const [attempt,retry]=useState(0);
  const first=verses[0],last=verses.at(-1);
  const interval=key=>first[key]===last[key]?first[key]:first[key]+" – "+last[key];
  const facts={"Revelation":chapter.revelationType,"Revelation order":chapter.revelationOrder,
    "Verses":chapter.versesCount,"Pages":interval("page_number"),"Juz":interval("juz_number"),"Hizb":interval("hizb_number")};
  const tafsir = kind === "tafsir";
  useEffect(()=>{
    let mounted = true;
    set(null);
    const request = tafsir ? qurancom.tafsir(prefs.tafsir,v.verse_key)
      : kind === "info" ? qurancom.chapterInfo(chapter.number) : qurancom.footnote(id,panel.source).then(text=>({text}));
    request.then(value=>{ if (mounted) set({edition:prefs.tafsir,value:value || {}}); }).catch(()=>{if (mounted) set({edition:prefs.tafsir,value:{}});});
    return ()=>{mounted=false;};
  },[kind,id,panel.source,chapter.number,tafsir,prefs.tafsir,v.verse_key,attempt]);
  return <>
    {tafsir && <select aria-label="Tafsir edition" value={prefs.tafsir} onChange={e=>save({...prefs,tafsir:+e.target.value})}>
      {tafsirs.map(t=><option key={t.id} value={t.id}>{t.name + " · " + t.language_name}</option>)}
    </select>}
    <div className="qr-flex">
      <small className="grow">{edition ? credit(editions,edition) : result?.resource_name || result?.source || "Quran.com"}</small>
      <button disabled={size<=13} aria-label="Decrease text size" onClick={()=>resize(size-1)}>A−</button>
      <button disabled={size>=34} aria-label="Increase text size" onClick={()=>resize(size+1)}>A+</button>
    </div>
    <div className="qr-scroll" key={prefs.tafsir}>
      {kind==="info" && <>
        <div className="qr-heading-title">
          <div><h3>{chapter.number}. {chapter.englishName}</h3><p>{chapter.englishNameTranslation}</p></div>
          <span lang="ar">{chapter.name}</span>
        </div>
        <dl className="qr-facts">{Object.entries(facts).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      </>}
      {tafsir && <>
        {result?.verses?.length>1 && <small>Commentary on {result.verses[0]}–{result.verses.at(-1)}</small>}
        <div dir="rtl" lang="ar" className="qr-quote">{v.text_uthmani}</div>
        {v.translations.map(t=><div key={t.resource_id}><p dir="auto">{plain(t.text)}</p><small>{credit(editions,t.resource_id)}</small></div>)}
      </>}
      {!result ? <Loader2 aria-label="Loading text" className="animate-spin"/> :
        result.text || result.short_text ? <Article html={result.text || result.short_text} size={size}/> :
        <div role="status"><p>This resource is currently unavailable.</p><button className="qr-primary" onClick={()=>retry(a=>a+1)}>Retry</button></div>}
      <small>Quran {kind==="info"?chapter.number:v.verse_key} · Quran Foundation</small>
    </div>
    {tafsir && <div className="qr-flex qr-bottom">
      <button disabled={n===1} onClick={()=>open(kind,n-1)}><ChevronLeft/>Previous</button>
      <button disabled={n===verses.length} onClick={()=>open(kind,n+1)}>Next<ChevronRight/></button>
    </div>}
  </>;
}
