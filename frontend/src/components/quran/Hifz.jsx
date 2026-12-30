import {useEffect,useMemo,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {ChevronLeft,ChevronRight,EyeOff,Play,Pause} from "lucide-react";
import {toast} from "sonner";
import {qurancom} from "../../lib/qurancom";
import {formatVerses,preferences,reciterName} from "./reader";
import {Words,usePageFont} from "./Words";
import useIndopak from "./useIndopak";
import {Recitation} from "./Recitation";
import {entries,review} from "./practice";
import {recordRecall} from "./memory";

const pretty=ts=>new Date(ts).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"});
const options=(start,end)=>Array.from({length:end-start+1},(_,i)=><option key={start+i}>{start+i}</option>);
const url=key=>"/quran/practice?tab=hifz&s="+key.split(":")[0]+"&n="+key.split(":")[1];

export function Revision({practice}){
  const [now,setNow]=useState(Date.now);
  const list=entries(practice.data.reviews).sort((a,b)=>a[1].due-b[1].due);
  const due=list.filter(([,v])=>v.due<=now);
  const next=list[due.length]?.[1].due;
  useEffect(()=>{
    const refresh=()=>setNow(Date.now());
    const timer=next && setTimeout(refresh, Math.min(86400000,Math.max(1,next-Date.now()+1)));
    window.addEventListener("focus",refresh);
    return ()=>{clearTimeout(timer);window.removeEventListener("focus",refresh);};
  },[next,now]);
  return <>
    <div className="qp-banner"><h2>Smart revision</h2>
      <p>{list.length?due.length+" due now · "+(list.length-due.length)+" scheduled":"Rate an ayah in Hifz to schedule your first review."}</p>
      <Link className="qp-primary" to={due.length?url(due[0][0]):"/quran/practice"}>{due.length?"Review "+due[0][0]:"Open Hifz"}</Link>
    </div>
    <p>Again in 10 minutes · Hard tomorrow · Good after 2, 4, 7, 14 or 30 days of successful reviews.</p>
    {list.map(([key,v])=><div className="qp-row" key={key}>
      <Link to={url(key)}><strong>Ayah {key}</strong><small>{v.rating} · {pretty(v.due)}</small></Link>
      <label>Reschedule<input type="date" onChange={e=>{
        const date=new Date(e.target.value+"T00:00:00");
        if(!Number.isNaN(+date))practice.update(d=>{d.reviews[key]={...v,rating:"Manual",due:+date,at:Math.max(Date.now(),v.at+1)};});
      }}/></label>
      <Link className="qp-link" to={url(key)}>Practice →</Link>
    </div>)}
  </>;
}

function Passage({verse,prefs,limit,state}){
  const ref=useRef(null);
  const font=usePageFont(verse.page_number,prefs,ref);
  const source=useMemo(()=>[verse],[verse]);
  const [row]=useIndopak(source,prefs.script==="indopak");
  return <div ref={ref} className="qr" aria-live="polite">
    {limit===0?<p className="qp-hidden">Ayah hidden · {verse.words.length-1} words</p>:
      <div className="reciting"><Words readOnly verse={row} prefs={prefs} font={font} limit={limit>=verse.words.length-1?undefined:limit}
        spoken={state.word} through={state.through}/></div>}
  </div>;
}

function Session({practice,verses,config,change,prefs}){
  const {s,from,to,each,reciter}=config;
  const audio=useRef(),engine=useRef();
  const [state,set]=useState({});
  const [hint,reveal]=useState({});
  const usedHints=useRef(new Set());
  const [result,rate]=useState(null);
  const n=state.active?state.verse:config.n;
  const verse=verses[n-1],key=verse.verse_key;
  const total=verse.words.length-1;
  const limit=hint.full?total:hint.key===key?hint.count:0;
  const old=practice.data.reviews[key];
  useEffect(()=>{
    const player=new Recitation(audio.current,()=>({number:s,first:from,last:to,verses,
      prefs:{...prefs,reciter,autoNext:false,speakTranslation:false,speakTafsir:false},error:toast.error}),
      patch=>set(prev=>({...prev,...patch})));
    engine.current=player;
    return ()=>player.destroy();
  },[s,from,to,reciter,verses,prefs]);
  useEffect(()=>{rate(null);},[key]);
  // Store a verified ayah boundary, never the media clock. The final rating
  // and the next visit must refer to the ayah that just played.
  useEffect(()=>{
    if(state.active && state.verse!==config.n)change({n:state.verse});
  },[state.active,state.verse,config.n,change]);
  function listen(){
    if(state.active)engine.current.toggle();
    else {
      change({n:from});
      engine.current.start(from,{from,to,each});
    }
  }
  function mark(rating){
    if(result)return;
    const item=review(old,rating);
    item.at=Math.max(item.at,(old?.at||0)+1);
    recordRecall(item,old,usedHints.current.has(key));
    if(practice.update(d=>{if(d.reviews[key]?.at!==old?.at)throw Error();d.reviews[key]=item;d.session={...config,n,at:item.at};}))rate({old,item});
  }
  function undo(){
    if(practice.update(d=>{
      if(d.reviews[key]?.at!==result.item.at)throw Error();
      d.reviews[key]={...(result.old || {deleted:true}),at:Math.max(Date.now(),result.item.at+1)};
    }))rate(null);
  }
  function move(value){
    engine.current.stop();
    reveal({});
    change({n:value});
  }
  return <div className="qp-session">
    <audio ref={audio} preload="none"/>
    <div className="qp-row">
      <button aria-label="Previous ayah" disabled={n<=from} onClick={()=>move(n-1)}><ChevronLeft/></button>
      <Link to={"/quran/"+s+"#ayah="+n}>Ayah {key} · Page {verse.page_number}</Link>
      <button aria-label="Next ayah" disabled={n>=to} onClick={()=>move(n+1)}><ChevronRight/></button>
    </div>
    <Passage key={key} verse={verse} prefs={prefs} state={state} limit={limit}/>
    <div className="qp-actions">
      <button className="qp-primary" onClick={listen}>{state.playing?<Pause/>:<Play/>}{state.loading?"Loading…":state.playing?"Pause":state.active?"Resume":"Listen"}</button>
      {state.active && <button onClick={()=>move(n)}>Stop</button>}
      <button disabled={limit>=total} onClick={()=>{usedHints.current.add(key);reveal({key,count:limit+1});}}>Reveal word</button>
      <button onClick={()=>reveal({full:limit<total})}>{limit>=total?<><EyeOff/> Hide</>:"Reveal ayah"}</button>
    </div>
    <div className="qp-recall">
      {state.active?<p>Playing {from}–{to} · Repeat {state.plan?.pass} of {each}. Stop to rate this ayah.</p>:result?
        <><p role="status">{result.item.rating} · Next review {pretty(result.item.due)}</p>
          <div className="qp-actions"><button onClick={undo}>Undo</button>
          {n<to?<button onClick={()=>move(n+1)}>Next ayah →</button>:<Link to="?tab=revision">Review schedule →</Link>}</div></>:
        <><h3>How was your recall?</h3>
          <div className="qp-actions">{["Again","Hard","Good"].map(label=><button key={label} onClick={()=>mark(label)}>{label}</button>)}</div>
          {old && !old.deleted && <small>Scheduled for {pretty(old.due)}</small>}</>}
    </div>
  </div>;
}

export default function Hifz({practice,params,chapters,reciters}){
  const [prefs]=useState(()=>({...preferences(),mode:"verse",meaning:false,latin:false}));
  const [draft,set]=useState(null);
  const saved=practice.data.session;
  const target=Number(params.get("s"));
  const s=draft?.s || (chapters[target-1]?target:saved?.s || 1);
  const chapter=chapters[s-1],max=chapter.numberOfAyahs;
  const verse=Number(params.get("n"));
  const n=Number.isInteger(verse) && verse>0 && verse<=max?verse:1;
  const config=draft || (target || !saved || saved.to>max?
    {s,n,from:n,to:target?n:Math.min(3,max),each:saved?.each || 3,reciter:saved?.reciter || prefs.reciter}:saved);
  const {from,to,each,reciter}=config;
  const [source,load]=useState({});
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    qurancom.verses(s,"20",prefs.language,controller.signal).then(rows=>{
      if(!controller.signal.aborted)load({s,rows:formatVerses({number:s,versesCount:max},rows,[20])});
    }).catch(()=>{if(!controller.signal.aborted)load({s,error:true});});
    return ()=>controller.abort();
  },[s,max,attempt,prefs.language]);
  function change(patch){
    const session={...config,...patch,at:Date.now()};
    set(session);
    practice.update(d=>{d.session=session;});
  }
  return <div className="qp-grid">
    <aside>
      <h2>Hifz</h2>
      <label>Surah<select value={s} onChange={e=>change({s:+e.target.value,n:1,from:1,to:1})}>
        {chapters.map(c=><option key={c.number} value={c.number}>{c.number}. {c.englishName}</option>)}
      </select></label>
      <div className="qp-fields">
        <label>From<select value={from} onChange={e=>change({from:+e.target.value,n:+e.target.value,to:Math.max(to,+e.target.value)})}>{options(1,max)}</select></label>
        <label>To<select value={to} onChange={e=>change({to:+e.target.value,n:from})}>{options(from,max)}</select></label>
        <label>Loops<select value={each} onChange={e=>change({each:+e.target.value})}>{options(1,10)}</select></label>
      </div>
      <label>Reciter<select value={reciter} onChange={e=>change({reciter:+e.target.value})}>
        {!reciters.some(r=>r.id===reciter) && <option value={reciter}>{reciterName([],reciter)}</option>}
        {reciters.map(r=><option key={r.id} value={r.id}>{reciterName(reciters,r.id)}</option>)}
      </select></label>
    </aside>
    {source.s!==s?<p role="status">Loading passage…</p>:source.error?<button onClick={()=>{load({});retry(v=>v+1);}}>Couldn’t load the full passage. Retry</button>:
      <Session key={[s,from,to,each,reciter].join(":")} {...{practice,config,change,prefs}} verses={source.rows}/>}
  </div>;
}
