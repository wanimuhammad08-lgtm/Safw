import { useMemo, useState } from "react";
import { ChevronRight, CircleCheck, Circle } from "lucide-react";
import { toast } from "sonner";
import { PRESETS } from "../../lib/dhikr";
import { credit, plain } from "./reader";

const supplications=PRESETS.filter(p=>p.source==="quran-uthmani" && p.ref!=="3:173" && /^\d+:\d+$/.test(p.ref) && p.occasion);
export function QuranDuas({chapter,go}) {
  const ordered=[...supplications].sort((a,b)=>Number(b.ref.startsWith(chapter.number+":"))-Number(a.ref.startsWith(chapter.number+":")));
  return <>
    <h3>Duas from the Quran</h3>
    {ordered.map(d=><details className="qr-dua" key={d.ref}>
      <summary>{d.occasion} · {d.ref}</summary>
      <div className="qr-quote" dir="rtl" lang="ar">{d.arabic}</div>
      <p><i>{d.label}</i></p>
      <small>Meaning in brief</small>
      <div>{d.meaning}</div>
      <button className="qr-destination" onClick={()=>go(...d.ref.split(":").map(Number))}>
        Read Quran {d.ref} <ChevronRight/>
      </button>
    </details>)}
  </>;
}

export default function ReadingPlan({chapter,verses,editions,n,open}) {
  const key="safw:plan:"+chapter.number;
  const [completed,set]=useState(()=>{
    try {
      const data=JSON.parse(localStorage.getItem(key));
      return Array.isArray(data)?data.filter(i=>Number.isInteger(i) && !!verses[i-1]):[];
    } catch{return [];}
  });
  const [selected,choose]=useState(n);
  const verse=verses[selected-1];
  const done=completed.includes(selected);
  const next=useMemo(()=>verses.find(v=>!completed.includes(v.verse_number)),[completed,verses]);
  function toggle() {
    const result=done?completed.filter(i=>i!==selected):[...completed,selected];
    set(result);
    try {localStorage.setItem(key,JSON.stringify(result));}
    catch {toast.info("Progress is available for this visit only");}
  }
  return <>
    <h3>Safw study plan · {chapter.englishName}</h3>
    <p>Study one ayah at a time. Read its translation, explore the tafsir and record a reflection. Progress stays in this browser.</p>
    <div className="qr-plan">
      <small>{completed.length} of {verses.length} verses studied</small>
      <progress aria-label="Surah study progress" value={completed.length} max={verses.length}/>
      <div className="qr-flex">
        <select value={selected} aria-label="Study plan verse" onChange={e=>choose(+e.target.value)}>
          {verses.map(v=><option value={v.verse_number} key={v.id}>{v.verse_key+(completed.includes(v.verse_number)?" ✓":"")}</option>)}
        </select>
        {next && next!==verse && <button onClick={()=>choose(next.verse_number)}>Resume {next.verse_key}</button>}
      </div>
      {selected!==n && <>
        <div className="qr-quote" lang="ar" dir="rtl">{verse.text_uthmani}</div>
        {verse.translations.map(t=><div key={t.resource_id}><p dir="auto">{plain(t.text)}</p><small>{credit(editions,t.resource_id)}</small></div>)}
      </>}
      <div className="qr-flex qr-wrap">
        <button onClick={()=>open("tafsir",selected,{returnToPlan:true})}>Tafsir</button>
        <button onClick={()=>open("lessons",selected,{returnToPlan:true})}>Lessons</button>
        <button onClick={()=>open("note",selected)}>Note</button>
      </div>
      <button className="qr-primary" onClick={toggle}>{done?<CircleCheck/>:<Circle/>}{done?"Studied · Undo":"Mark as studied"}</button>
    </div>
  </>;
}
