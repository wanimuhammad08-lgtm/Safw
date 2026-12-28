import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Loader2 } from "lucide-react";
import { qurancom } from "../../lib/qurancom";
import { knownTafsirGap } from "./translationGroups";
import { credit, plain } from "./reader";

// Render provider headings and paragraphs as React text only. Never insert
// remote HTML or allow it to load images, scripts or third-party frames.
function Article({html,size}) {
  const blocks=useMemo(()=>html.split(/(<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>)/gi)
    .flatMap((block,i)=>plain(block).split(/\n+/).filter(Boolean)
      .map(body=>({heading:i%2===1,body}))),[html]);
  return <div className="qr-prose" style={{fontSize:size}}>
    {blocks.map(({heading,body},i)=>heading?<h3 key={i} id={"qr-section-"+i} dir="auto">{body}</h3>:<p key={i} dir="auto">{body}</p>)}
    {blocks.filter(b=>b.heading).length>2 && <details className="qr-section-picker"><summary>Jump to section</summary><select aria-label="Jump to section" defaultValue="" onChange={e=>{
      document.getElementById("qr-section-"+e.target.value)?.scrollIntoView({block:"start"});
    }}>
      <option disabled value="">Jump to section</option>
      {blocks.map(({heading,body},i)=>heading && <option key={i} value={i}>{body}</option>)}
    </select></details>}
  </div>;
}

export function TextControls({size,resize}) {
  return <div role="group" aria-label="Text size" className="qr-study-size">
    <button disabled={size<=13} aria-label="Decrease text size" onClick={()=>resize(size-1)}><Minus/></button>
    <output aria-live="polite">{size}</output>
    <button disabled={size>=34} aria-label="Increase text size" onClick={()=>resize(size+1)}><Plus/></button>
  </div>;
}

export function Editions({tafsirs,prefs,save}) {
  const selected=tafsirs.find(t=>t.id===prefs.tafsir);
  const language=selected?.language_name;
  const langs=[...new Set(tafsirs.map(t=>t.language_name))].sort();
  const choose=tafsir=>save({...prefs,tafsir});
  if (!langs.length) return <small>Edition catalog unavailable</small>;
  return <>
    <select aria-label="Tafsir language" value={language || ""} onChange={e=>choose(tafsirs.find(t=>t.language_name===e.target.value).id)}>
      {!language && <option value="" disabled>Choose language</option>}
      {langs.map(l=><option key={l} value={l}>{l[0].toUpperCase()+l.slice(1)}</option>)}
    </select>
    {tafsirs.filter(t=>t.language_name===language).map(t=>
      <button key={t.id} aria-pressed={t.id===prefs.tafsir} onClick={()=>choose(t.id)}>{t.name}</button>)}
  </>;
}

export default function TafsirModal({ panel, prefs, verses, editions, chapter, studySize, tafsirs=[], chooseTafsir }) {
  const { kind, n, id, edition } = panel;
  const v = verses[n-1];
  const [response, set] = useState(null);
  const [size, resize] = useState(prefs.translationSize);
  const [attempt,retry]=useState(0);
  const [language,lang]=useState("en");
  const [author,choose]=useState("ashur");
  const info=kind==="info", tafsir=kind==="tafsir";
  const selected=tafsirs.find(t=>t.id===prefs.tafsir);
  const alternatives=tafsir && selected && chooseTafsir ? tafsirs.filter(t=>
    t.id!==selected.id && t.language_name===selected.language_name && !knownTafsirGap(t.id,v.verse_key)
  ).slice(0,2) : [];
  const first=verses[0],last=verses.at(-1);
  const interval=key=>first[key]===last[key]?first[key]:first[key]+" – "+last[key];
  const facts={"Revelation":chapter.revelationType,"Revelation order":chapter.revelationOrder,
    "Verses":chapter.versesCount,"Pages":interval("page_number"),"Juz":interval("juz_number"),"Hizb":interval("hizb_number")};
  const resource=[kind,v.verse_key,id,prefs.tafsir,author,language,attempt].join("/");
  const result=response?.resource===resource?response.value:null;
  useEffect(()=>{
    let mounted = true;
    const request = tafsir ? qurancom.tafsir(prefs.tafsir,v.verse_key)
      : !info ? qurancom.footnote(id,panel.source).then(text=>({text}))
      : author==="maududi" ? qurancom.chapterInfo(chapter.number) : qurancom.chapterSummary(chapter.number,language);
    request.then(value=>{if(mounted)set({resource,value:value || {}});})
      .catch(()=>{if(mounted)set({resource,value:{}});});
    return ()=>{mounted=false;};
  },[resource,id,panel.source,chapter.number,tafsir,info,prefs.tafsir,v.verse_key,language,author]);
  return <div className={tafsir?"qr-commentary":info?"qr-scroll qr-study-scroll":"qr-scroll"}>
    {info && <>
      <div className="qr-heading-title">
        <div><h3>{chapter.number}. {chapter.englishName}</h3><p>{chapter.englishNameTranslation}</p></div>
        <span lang="ar" dir="rtl">{chapter.name}</span>
      </div>
      <dl className="qr-facts">{Object.entries(facts).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </>}
    {!tafsir && <div className="qr-edition-tabs">
      <TextControls {...{size,resize}}/>
      {info && <>
        <select aria-label="Surah info language" value={language} onChange={e=>{lang(e.target.value);choose("ashur");}}>
          <option value="en">English</option><option value="ar">العربية</option><option value="ur">اردو</option>
        </select>
        <button aria-pressed={author==="ashur"} onClick={()=>choose("ashur")}>Ibn Ashur</button>
        {language==="en" && <button aria-pressed={author==="maududi"} onClick={()=>choose("maududi")}>A. Maududi</button>}
      </>}
    </div>}
    <div key={resource} className="qr-publication">
      {!tafsir && <small dir="auto">{edition ? credit(editions,edition) : result?.resource_name || result?.source}</small>}
      {tafsir && result?.verses?.length>1 && <small>Commentary on {result.verses[0]}–{result.verses.at(-1)}</small>}
      {!result ? <Loader2 aria-label="Loading text" className="animate-spin"/> :
        result.text || result.short_text ? <Article html={result.text || result.short_text} size={studySize || size}/> :
        tafsir && knownTafsirGap(prefs.tafsir,v.verse_key) ?
        <div className="qr-missing-study">
          <p role="status"><bdi>{selected?.name || "Tafsir "+prefs.tafsir}</bdi> has no published entry on Quran.com for {v.verse_key}.</p>
          {alternatives.length>0 && <><p>Read another tafsir for this verse</p>
            {alternatives.map(t=><button key={t.id} dir="auto" onClick={()=>chooseTafsir(t.id)}>{t.name}</button>)}</>}
          <button onClick={()=>retry(a=>a+1)}>Check again</button>
        </div> :
        <div role="status"><p>This resource is currently unavailable.</p><button className="qr-primary" onClick={()=>retry(a=>a+1)}>Retry</button></div>}
      {tafsir && <small dir="auto">{result?.resource_name || result?.source}</small>}
      <small>Quran {info?chapter.number:v.verse_key} · Quran Foundation</small>
    </div>
  </div>;
}
