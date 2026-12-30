import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {toast} from "sonner";
import {entries,review} from "./practice";
import {patterns} from "./memory";
import {usePractice} from "./usePractice";
import {libraryRequest} from "./library";
import {checkedWord,putStudy,wordDigest} from "./studyData";

const stamp=t=>new Date(t).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"});
const position=row=>row.key+":"+row.position;

export function SaveWord({study,row,exact,page}){
  const [busy,setBusy]=useState(false);
  const ref=position(row);
  const prior=study.data.words[ref];
  if(!row.meaning)return null;
  if(prior && !prior.deleted)return <Link className="ql-ref" to={"/quran/study?tab=arabic&word="+ref}>Review saved word →</Link>;
  async function save(){
    setBusy(true);
    try{
      const digest=await wordDigest(row);
      const value={digest,id:row.id,page,exact,edition:59,due:0,step:0};
      if(study.update(d=>putStudy(d,"words",ref,prior,value)))toast.success("Saved in Safw Arabic");
    }catch{toast.error("Couldn’t verify this word.");}
    finally{setBusy(false);}
  }
  return <button disabled={busy} onClick={save}>Save word</button>;
}

function WordCard({location,record,study,advance}){
  const [result,set]=useState({});
  const [context,toggle]=useState(false);
  const [revealed,reveal]=useState(false);
  const [attempt,retry]=useState(0);
  const {exact,page,id,digest}=record;
  useEffect(()=>{
    const ac=new AbortController();
    libraryRequest("dictionary?"+new URLSearchParams({location,exact,page}),ac.signal)
      .then(data=>checkedWord(data,location,{id,digest}))
      .then(row=>{if(!ac.signal.aborted)set({row});})
      .catch(()=>{if(!ac.signal.aborted)set({error:true});});
    return ()=>ac.abort();
  },[location,id,digest,exact,page,attempt]);
  function change(value){
    if(study.update(d=>putStudy(d,"words",location,record,value)))advance();
  }
  const {row,error}=result;
  return <div>
    <div className="qp-row"><strong>Word {location}</strong><button onClick={()=>change({deleted:true})}>Remove</button></div>
    {error?<div role="alert"><p>We couldn’t verify the saved word and meaning. Check your connection or remove and save the current entry again.</p>
      <button className="qp-primary" onClick={()=>{set({});retry(x=>x+1);}}>Retry</button></div>:
      !row?<p role="status">Checking the original meaning…</p>:<>
      <div className="qs-flash">
        <div className="ql-ar" dir="rtl" lang="ar">{row.form}</div>
        {revealed?<strong dir="auto">{row.meaning}</strong>:<p>What does this word mean here?</p>}
        <div className="qp-actions">
          <button aria-expanded={context} onClick={()=>toggle(!context)}>{context?"Hide context":"See context"}</button>
          {!revealed && <button className="qp-primary" onClick={()=>reveal(true)}>Reveal meaning</button>}
        </div>
      </div>
      {context && <div className="ql-ar" lang="ar" dir="rtl">{row.verse}</div>}
      {revealed && <div className="qp-actions">{["Again","Hard","Good"].map(r=>
        <button key={r} onClick={()=>change({...record,...review(record,r)})}>{r}</button>)}</div>}
      <p>Quran Foundation · English word meanings · Edition 59</p>
      <Link className="ql-ref" to={"/quran/"+row.key.replace(":","#ayah=")}>Read {row.key} →</Link>
    </>}
  </div>;
}

export function Arabic({study,params}){
  const [focus,choose]=useState(params.get("word"));
  const [now,clock]=useState(Date.now);
  const deck=entries(study.data.words).sort((a,b)=>a[1].due-b[1].due || a[1].at-b[1].at);
  const due=deck.filter(([,record])=>record.due<=now);
  const next=deck[due.length]?.[1].due;
  useEffect(()=>{
    if(!next)return;
    const id=setTimeout(()=>clock(Date.now()),Math.min(86400000,Math.max(0,next-Date.now()+1)));
    return ()=>clearTimeout(id);
  },[next,now]);
  const current=deck.find(([ref])=>ref===focus) || due[0];
  return <>
    <h2>Safw Arabic</h2>
    <p>{due.length} due · {deck.length} saved · Separate from Hifz reviews</p>
    <div className="qs-grid">
      {!current?<div className="qp-banner"><h3>{deck.length?"You’re caught up":"Start with a word"}</h3>
        <p>{next?"Next review "+stamp(next):"Save a word in the dictionary to practise its meaning in the original ayah."}</p>
        <Link className="qp-primary" to="/quran/learn?tab=dictionary">Open dictionary →</Link></div>:
        <WordCard key={current[0]+current[1].at} location={current[0]} record={current[1]} study={study}
          advance={()=>{choose(null);clock(Date.now());}}/>}
      {deck.length>0 && <aside><h3>Your words</h3>{deck.map(([ref,x])=>
        <button className="qs-item" key={ref} aria-pressed={ref===current?.[0]} onClick={()=>choose(ref)}>
          {ref}<small>{x.due<=now?"Ready":stamp(x.due)}</small></button>)}</aside>}
    </div>
  </>;
}

export function Memory({owner}){
  const practice=usePractice(owner);
  const rows=patterns(practice.data.reviews);
  const [focus,select]=useState("");
  const current=rows.find(x=>x.key===focus)||rows[0];
  function dismiss(){
    const id=current.key;
    practice.update(data=>{
      const prior=data.reviews[id];
      if(prior.at!==practice.data.reviews[id].at)throw Error();
      const at=Math.max(Date.now(),prior.at+1);
      data.reviews[id]={...prior,dismissedAt:at,at};
    });
  }
  return <>
    <h2>Memory insights</h2>
    <p>Based on your last eight rated sessions per ayah within 90 days. Ratings less than 30 minutes apart count as one session. Only the latest rating in each session counts.</p>
    {!current?<div className="qp-banner"><h3>No recurring patterns yet</h3>
      <p>After three sessions on an ayah, you’ll see it here if you used word hints twice or rated it Hard or Again twice. Tracking starts with new sessions.</p>
      <Link className="qp-primary" to="/quran/practice">Practise Hifz →</Link></div>:
      <div className="qs-grid"><aside><h3>Review suggestions</h3>
        {rows.map(x=><button key={x.key} className="qs-item" aria-pressed={x===current} onClick={()=>select(x.key)}>
          Ayah {x.key}<small>{x.attempts.length} sessions</small></button>)}</aside>
        <section><h3>Ayah {current.key}</h3>
          <p>Sessions with word hints · {current.hints}<br/>Hard or Again · {current.difficult}</p>
          {current.attempts.map(x=><div className="qp-row" key={x.at}><small>{stamp(x.at)}</small>
            <strong>{x.rating}{x.hint?" · Word hint":""}</strong></div>)}
          <div className="qp-actions">
            <Link className="qp-primary" to={"/quran/practice?tab=hifz&s="+current.key.replace(":","&n=")}>Review this ayah</Link>
            <button onClick={dismiss}>Dismiss</button>
          </div>
          <small>Dismiss until your next rating. Your revision dates stay unchanged.</small>
        </section>
      </div>}
    <div className="qp-row"><small role="status">{practice.status}</small>
      {practice.syncNow && <button disabled={practice.status==="Syncing…"} onClick={practice.syncNow}>Sync now</button>}
    </div>
  </>;
}
