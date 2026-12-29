import {useEffect,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ArrowLeft} from "lucide-react";
import {useAuth} from "../context/AuthContext";
import {qurancom} from "../lib/qurancom";
import {colors,entries} from "../components/quran/practice";
import {usePractice} from "../components/quran/usePractice";
import PracticeLinks,{practiceTabs} from "../components/quran/PracticeLinks";
import Hifz,{Revision} from "../components/quran/Hifz";
import Planner from "../components/quran/Planner";
import "../components/quran/reader.css";
import "../components/quran/practice.css";

function Highlights({practice}){
  const [filter,select]=useState("");
  const items=entries(practice.data.marks).sort((a,b)=>a[0].localeCompare(b[0],"en",{numeric:true}));
  const groups=[...new Set(items.map(([,v])=>v.collection).filter(Boolean))];
  const active=groups.includes(filter)?filter:"";
  return <>
    <div className="qp-banner"><h2>Personal highlights</h2>
      <p>In Verse by Verse, open the three dots next to an ayah and choose Highlight.</p>
      <Link to="/quran" className="qp-primary">Browse surahs</Link>
    </div>
    {!!groups.length && <label>Collection<select value={active} onChange={e=>select(e.target.value)}>
      <option value="">All collections</option>{groups.map(g=><option key={g}>{g}</option>)}
    </select></label>}
    {items.filter(([,v])=>!active || v.collection===active).map(([key,v])=>{
      const [s,n]=key.split(":");
      return <div key={key} className="qp-row">
        <Link to={"/quran/"+s+"#ayah="+n}><strong>Ayah {key} →</strong><small>{v.collection}</small></Link>
        <select aria-label={"Highlight color "+key} data-mark={v.color} value={v.color} onChange={e=>{
          const color=e.target.value;
          practice.update(d=>{d.marks[key]={...v,color,at:Math.max(v.at+1,Date.now())};});
        }}>
          {Object.entries(colors).map(([c,title])=><option value={c} key={c}>{title}</option>)}
        </select>
        <button onClick={()=>practice.update(d=>{d.marks[key]={deleted:true,at:Math.max(v.at+1,Date.now())};})}>Remove</button>
      </div>;
    })}
  </>;
}

function Practice({owner}){
  const practice=usePractice(owner);
  const [params]=useSearchParams();
  const tab=practiceTabs.find(([id])=>params.get("tab")===id)?.[0] || "hifz";
  const [chapters,set]=useState(null);
  const [reciters,list]=useState([]);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(tab!=="hifz")return;
    let active=true;
    qurancom.chapters().then(rows=>{
      if(rows.length!==114 || rows.some((c,i)=>c.number!==i+1 || !c.numberOfAyahs))throw Error();
      if(active)set(rows);
    }).catch(()=>{if(active)set([]);});
    qurancom.reciters().then(rows=>{if(active)list(rows);}).catch(()=>{});
    return ()=>{active=false;};
  },[tab,attempt]);
  return <section className="qp">
    <header><Link to="/quran"><ArrowLeft/>Quran</Link><small role="status">{practice.status}</small></header>
    <h1>Quran practice</h1>
    <PracticeLinks active={tab}/>
    {tab==="revision" && <Link className="qp-row mb-4" to="/quran/study?tab=memory">View memory insights →</Link>}
    {tab==="planner"?<Planner practice={practice}/>:tab==="revision"?<Revision practice={practice}/>:tab==="highlights"?<Highlights practice={practice}/>:
      !chapters?<p role="status">Loading surahs…</p>:!chapters.length?<button onClick={()=>{set(null);retry(n=>n+1);}}>Couldn’t load surahs. Retry</button>:
      <Hifz key={params.toString()} {...{practice,params,chapters,reciters}}/>}
  </section>;
}
export default function QuranPractice(){
  const owner=useAuth().user?.id;
  return <Practice key={owner || "guest"} owner={owner}/>;
}
