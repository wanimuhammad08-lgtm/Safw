import {lazy,useEffect,useMemo,useState} from "react";
import {Link} from "react-router-dom";
import {digital,ruleSegments} from "./digital";
import {plain,preferences} from "./reader";
import PlayAyah from "./PlayAyah";
import {useResource} from "./library";
import {stories,sciences,rules} from "./guideIndex";

function Source({id,children}){
  return <a className="sg-source" href={"https://drive.google.com/file/d/"+id+"/view"} target="_blank" rel="noopener noreferrer">{children} ↗</a>;
}
function useIndex(kind){
  const [result,show]=useState({});
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!kind)return;
    const ac=new AbortController();
    digital(kind,ac.signal).then(data=>{if(!ac.signal.aborted)show({data});})
      .catch(()=>{if(!ac.signal.aborted)show({error:true});});
    return ()=>ac.abort();
  },[kind,attempt]);
  return {...result,retry(){show({});retry(i=>i+1);}};
}
function Loading({result}){
  return result.error?<div role="alert">Source unavailable. <button className="qp-primary" onClick={result.retry}>Retry</button></div>:<p role="status">Checking the source…</p>;
}
function Nav({i,set,total,label}){
  return <div className="qp-actions">
    <button disabled={!i} onClick={()=>set(i-1)}>Previous</button>
    <small>{label} {i+1} / {total}</small>
    <button disabled={i+1>=total} onClick={()=>set(i+1)}>Next</button>
  </div>;
}
function QuranLines({s,start,end}){
  const roman=useIndex(831);
  const pack=useResource("packs/"+s+"?english=true");
  if(!pack.data)return <Loading result={pack}/>;
  const verses=pack.data.verses.slice(start-1,end);
  if(!verses.length || verses.length!==end-start+1 || verses.some(([key,ar],i)=>key!==s+":"+(start+i)||!ar))return <p role="alert">Verse range unavailable.</p>;
  return verses.map(([key,ar,en],i)=><article className="sg-line" key={key}>
    <Link className="ql-ref" to={"/quran/"+s+"#ayah="+(start+i)}>{pack.data.title} · {key} →</Link>

      <div className="ql-ar" dir="rtl" lang="ar">{ar}</div>
      <div className="sg-tr" lang="en">{plain(en)}</div>
      {roman.data && <p className="sg-tr" lang="ur-Latn">{plain(roman.data.get(key))}</p>}
      {!i && roman.error && <button className="qp-link" onClick={roman.retry}>Retry Roman Urdu</button>}
  </article>);
}
function Lessons({story}){
  const entries=story?stories:sciences;
  const [i,pick]=useState(0);
  const [title,page,s,start,end,prompt,summary,focus]=entries[i];
  const change=x=>{pick(x);window.scrollTo(0,0);};
  return <>
    <label>{story?"Story":"Chapter"}<select value={i} onChange={e=>pick(+e.target.value)}>
      {entries.map(([name],j)=><option key={j} value={j}>{j+1}. {name}</option>)}
    </select></label>
    <div className="qp-banner"><small>{story?"Ibn Katheer · Stories of the Quran":"Ahmad von Denffer · Sciences of the Quran"}</small>
      <h2>{title}</h2>
      <Link className="ql-ref" to={"/quran/"+s+"#ayah="+start}>Quran {s}:{start}{end>start?"–"+end:""} →</Link>
      {summary && <p>{summary}</p>}
      <p><strong>As you read</strong> · {prompt}</p>
      {focus && <div className="sg-focus"><Link to={"/quran/"+s+"#ayah="+focus}>Focus on {s}:{focus} →</Link>
        <PlayAyah key={i} verse={s+":"+focus} reciter={preferences().reciter}/></div>}
      <Source id={story?"1V7JP8RzWwlopt6aSxUM7d0Rx7-afexNF":"17u60HuO6Glq4iwJ9T7HX8wN6WuwRfocv"}>Study reference · PDF p. {page}</Source>
    </div>
    <small>Selected ayahs · Saheeh International and Maududi (Roman Urdu) · Quran Foundation</small>
    <QuranLines s={s} start={start} end={end}/>
    <Nav i={i} set={change} total={entries.length} label={story?"Story":"Chapter"}/>
  </>;
}
function Meanings({verse}){
  const roman=useIndex(831),en=useIndex(20);
  return <>{[[en,"en","Saheeh International"],[roman,"ur-Latn","Abul Ala Maududi · Roman Urdu"]].map(([index,lang,label])=>
    <div className="wb-language" key={lang}><small>{label}</small>
      {index.data?<p lang={lang}>{plain(index.data.get(verse))}</p>:<Loading result={index}/>}
    </div>)}</>;
}
function Tajweed(){
  const [meaning,expand]=useState(false);
  const index=useIndex("rules");
  const [i,pick]=useState(0),[j,go]=useState(0);
  const [tag,name,help,page]=rules[i];
  const examples=useMemo(()=>index.data?Array.from(index.data)
    .filter(([,text])=>text.includes("<tajweed class="+tag+">"))
    .map(([key,text])=>[key,ruleSegments(text,tag)])
    .filter(([,parts])=>parts?.some(([,marked])=>marked)):[],[index.data,tag]);
  if(!index.data)return <Loading result={index}/>;
  const [ref,text]=examples[j]||[];
  return <>
    <label>Rule<select value={i} onChange={e=>{pick(+e.target.value);go(0);}}>
      {rules.map(([id,label],k)=><option value={k} key={id}>{label}</option>)}
    </select></label>
    <div className="qp-banner"><h2>{name}</h2><p>{help}</p>
      {page?<Source id="13OC_BQ_OsFwO-ADygsnSrJ2RblHh7E_1">Tajweed rules for Quranic recitation · PDF p. {page}</Source>:<small>Quran.com · Tajweed annotations</small>}
    </div>
    {text?<><small>Only the selected rule is highlighted · Quran.com Tajweed annotations</small>
      <div className="ql-ar sg-rules" lang="ar" dir="rtl">{text.map(([value,marked],k)=>
        marked?<mark key={k}>{value}</mark>:value)}</div>
      <div className="sg-focus"><Link className="ql-ref" to={"/quran/"+ref.replace(":","#ayah=")}>Quran {ref} →</Link>
        <PlayAyah key={ref} verse={ref} reciter={preferences().reciter}/>
        <button aria-expanded={meaning} onClick={()=>expand(!meaning)}>{meaning?"Hide translations":"Translations"}</button>
      </div>
      {meaning && <Meanings verse={ref}/>}
      <Nav i={j} set={go} total={examples.length} label="Example"/></>:<p>Examples unavailable.</p>}
  </>;
}
const Teacher=lazy(()=>import("./TajweedTeacher"));
const Original=lazy(()=>import("./SourceReader"));
const Book=lazy(()=>import("./BookText"));
export default function Guides({tab}){
  const tajweed=tab==="tajweed";
  const [mode,set]=useState(0);
  const tabs=tajweed?["Word by word","Rules","Book"]:["Read the book","Study ayahs"];
  return <>
    <div className="bk-tabs">{tabs.map((label,i)=>
      <button key={i} aria-pressed={i===mode} onClick={()=>set(i)}>{label}</button>)}</div>
    {tajweed?(mode===0?<Teacher/>:mode===1?<Tajweed/>:<Original kind="tajweed"/>):
      mode===0?<Book kind={tab}/>:<Lessons story={tab==="stories"}/>}
  </>;
}
