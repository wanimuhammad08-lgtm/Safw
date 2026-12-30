import {useEffect,useMemo,useState} from "react";
import {Link} from "react-router-dom";
import {digital,ruleSegments} from "./digital";
import {plain} from "./reader";
import {useResource} from "./library";
import {stories,sciences,rules} from "./guideIndex";
import Trace from "./Trace";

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
function QuranLines({s,start,end,roman,trace}){
  const pack=useResource("packs/"+s+(roman||trace?"":"?english=true"));
  if(!pack.data)return <Loading result={pack}/>;
  const verses=pack.data.verses.slice(start-1,end);
  if(!verses.length || verses.length!==end-start+1 || verses.some(([key,ar],i)=>key!==s+":"+(start+i)||!ar))return <p role="alert">Verse range unavailable.</p>;
  return verses.map(([key,ar,en],i)=><article className="sg-line" key={key}>
    <Link className="ql-ref" to={"/quran/"+s+"#ayah="+(start+i)}>{pack.data.title} · {key} →</Link>
    {trace?<Trace text={ar}/>:<>
      <div className="ql-ar" dir="rtl" lang="ar">{ar}</div>
      <div className="sg-tr" lang={roman?"ur-Latn":"en"}>{plain(roman?roman.get(key):en)}</div>
    </>}
  </article>);
}
function Chapter({trace}){
  const catalog=useResource("packs");
  const roman=useIndex(trace?null:831);
  const [s,pick]=useState(1),[i,move]=useState(0);
  if(!catalog.data)return <Loading result={catalog}/>;
  if(!trace && !roman.data)return <Loading result={roman}/>;
  const chapter=catalog.data.chapters[s-1];
  const length=trace?1:10, start=i*length+1;
  const change=n=>{move(n);window.scrollTo(0,0);};
  return <>
    <p>{trace?"Select an ayah, tap a word and trace its shape.":"Abul Ala Maududi · Roman Urdu translation · Quran.com edition 831. The Arabic appears above each translation."}</p>
    <div className="sg-pick">
      <label>Surah<select value={s} onChange={e=>{pick(+e.target.value);move(0);}}>
        {catalog.data.chapters.map(x=><option key={x.s} value={x.s}>{x.s}. {x.title}</option>)}
      </select></label>
      <label>Ayah<select value={i} onChange={e=>move(+e.target.value)}>
        {Array.from({length:Math.ceil(chapter.count/length)},(_,j)=><option key={j} value={j}>{j*length+1}{!trace && " – "+Math.min(chapter.count,(j+1)*length)}</option>)}
      </select></label>
    </div>
    <QuranLines s={s} start={start} end={Math.min(chapter.count,start+length-1)} roman={roman.data} trace={trace}/>
    <Nav i={i} set={change} total={Math.ceil(chapter.count/length)} label={trace?"Ayah":"Section"}/>
    {trace?<Source id="1dVpDwJii7d3gbYvw-H3pI8grMcaegxDK">Tracing workbook</Source>:
      <Link className="ql-ref" to="/quran/learn?tab=offline">Download Roman Urdu for offline reading →</Link>}
  </>;
}
function Lessons({story}){
  const entries=story?stories:sciences;
  const [i,pick]=useState(0);
  const [title,page,s,start,end,prompt,summary]=entries[i];
  const change=x=>{pick(x);window.scrollTo(0,0);};
  return <>
    <label>{story?"Story":"Chapter"}<select value={i} onChange={e=>pick(+e.target.value)}>
      {entries.map(([name],j)=><option key={j} value={j}>{j+1}. {name}</option>)}
    </select></label>
    <div className="qp-banner"><small>{story?"Ibn Katheer · Stories of the Quran":"Ahmad von Denffer · Sciences of the Quran"}</small>
      <h2>{title}</h2>{summary && <p>{summary}</p>}
      <p>{prompt}</p>
      <Source id={story?"1V7JP8RzWwlopt6aSxUM7d0Rx7-afexNF":"17u60HuO6Glq4iwJ9T7HX8wN6WuwRfocv"}>Study reference · PDF p. {page}</Source>
    </div>
    <small>Selected ayahs · Saheeh International · Quran Foundation</small>
    <QuranLines s={s} start={start} end={end}/>
    <Nav i={i} set={change} total={entries.length} label={story?"Story":"Chapter"}/>
  </>;
}
function Tajweed(){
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
      <Link className="ql-ref" to={"/quran/"+ref.replace(":","#ayah=")}>Listen in the reader · {ref} →</Link>
      <Nav i={j} set={go} total={examples.length} label="Example"/></>:<p>Examples unavailable.</p>}
  </>;
}
export default function Guides({tab}){
  if(tab==="tajweed")return <Tajweed/>;
  if(tab==="stories" || tab==="sciences")return <Lessons story={tab==="stories"}/>;
  return <Chapter trace={tab==="trace"}/>;
}
