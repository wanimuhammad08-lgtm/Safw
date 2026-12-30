import {lazy,Suspense,useEffect,useMemo,useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ArrowLeft,AudioLines,ChevronLeft,ChevronRight,Mic,Search,Square} from "lucide-react";
import SpokenPhrase from "../components/quran/SpokenPhrase";
import {API} from "../lib/api";
import {useAuth} from "../context/AuthContext";
import {useResource} from "../components/quran/library";
import {validKey,counts} from "../components/quran/studyData";
import {checkedRange,startFollowing,exactPhraseEnd} from "../components/quran/follow";
import "../components/quran/practice.css";
import "../components/quran/learn.css";
import "../components/quran/listening.css";

// The lowercase voiceClip.js is a PCM encoder, not a React component.
const Clip=lazy(()=>import("../components/quran/VoiceClip.jsx"));
const reader=key=>"/quran/"+key.replace(":","#ayah=");

function FindVerse(){
  const token=useAuth()?.session?.access_token;
  const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition;
  const catalog=useResource("packs");
  const [phrase,set]=useState(""),[audio,record]=useState(false),[lang,language]=useState("ar");
  const [result,show]=useState(null),[status,report]=useState("");
  const pending=useRef(null),input=useRef(null);
  useEffect(()=>()=>pending.current?.abort(),[]);
  function edit(value){
    pending.current?.abort();
    pending.current=null;
    set(value);show(null);report("");
  }
  async function find(page){
    if(pending.current || !phrase.trim() || audio)return;
    const controller=new AbortController();
    pending.current=controller;
    report("Checking the Quran Foundation text…");
    show(null);
    try{
      const english=/[a-z]/i.test(phrase);
      const response=await fetch(API+"/quran/library/passages",{
        method:"POST",credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({phrase:phrase.trim(),page})
      });
      if(controller.signal.aborted)return;
      if(response.status===422){report("Use a short phrase in Arabic or English, one language at a time.");return;}
      if(!response.ok)throw Error();
      const data=await response.json();
      if(controller.signal.aborted)return;
      if(data.source!=="quran-foundation" || data.edition!==(english?20:null) ||
        !Number.isInteger(data.total) || data.total<0 || data.total>6236 ||
        !Array.isArray(data.items) || data.items.length!==Math.min(12,data.total-(page-1)*12) ||
        data.items.some(row=>!validKey(row.key) || !row.verse?.trim() || (english && !row.translation?.trim())))throw Error();
      show({...data,page});
      report(data.total?data.total+" matching "+(data.total===1?"ayah":"ayahs")+" · Page "+page+" of "+Math.ceil(data.total/12):
        "No exact match. Try fewer consecutive words from one ayah.");
    }catch{
      if(!controller.signal.aborted)report("Couldn’t check the source. Please try again.");
    }finally{
      if(pending.current===controller)pending.current=null;
    }
  }
  return <>
    <div className="qp-banner">
      <h2>Which surah did I hear?</h2>
      <p>Recite a few consecutive Arabic words you remember. You can also type a phrase or search the Saheeh International translation. Check the matches before opening a surah.</p>
      <form onSubmit={e=>{e.preventDefault();find(1);}}>
        <label>Phrase you remember
          <input ref={input} type="search" autoComplete="off" dir="auto" value={phrase} maxLength={180}
            placeholder="Arabic or English" onChange={e=>edit(e.target.value)}/>
        </label>
        <div className="qp-actions">
          <button className="qp-primary" disabled={!phrase.trim() || audio}><Search/> Find matches</button>
          {(token||Recognition) && <button type="button" aria-expanded={audio} onClick={()=>{edit(phrase);record(!audio);}}><Mic/>{audio?"Close recorder":"Use my voice"}</button>}
        </div>
      </form>
      {!token && <small><Link className="underline" to="/more/profile">Sign in to upload a recording</Link> · You can also type a phrase.</small>}
      {audio && <>

        <label>Spoken language<select value={lang} onChange={e=>language(e.target.value)}>
          <option value="ar">Arabic</option><option value="en">English</option>
        </select></label>
        {!token && Recognition && <SpokenPhrase key={lang} Recognition={Recognition} lang={lang} done={value=>{
          edit(value);record(false);report("Review the transcript, then choose Find matches.");input.current?.focus();
        }}/>}
        {token && <Suspense fallback={<p>Opening recorder…</p>}><Clip key={lang} token={token} lang={lang} phrase done={value=>{
          if(!value.trim() || value.length>180)return false;
          edit(value);record(false);report("Review the transcript, then choose Find matches.");input.current?.focus();
        }}/></Suspense>}
      </>}
    </div>
    <p role="status">{status}</p>
    {result?.items.map(row=><article className="qf-result" key={row.key}>
      <Link className="ql-ref" to={reader(row.key)}>{catalog.data?.chapters?.[Number(row.key.split(":")[0])-1]?.title || "Surah "+row.key.split(":")[0]} · {row.key} →</Link>
      <div lang="ar" dir="rtl" className="ql-ar">{row.verse}</div>
      {row.translation && <div lang="en">{row.translation}</div>}
    </article>)}
    {result?.total>12 && <nav className="qp-actions" aria-label="Matching passages">
      <button disabled={result.page===1} onClick={()=>find(result.page-1)}>Previous</button>
      <button disabled={result.page*12>=result.total} onClick={()=>find(result.page+1)}>Next matches</button>
    </nav>}
  </>;
}

function FollowPassage({s,first,last}){
  const {data,error,retry}=useResource("practice-words?surah="+s+"&first="+first+"&last="+last);
  const words=useMemo(()=>checkedRange(data,s,first,last),[data,s,first,last]);
  const token=useAuth()?.session?.access_token;
  const [mode,choose]=useState(()=>(window.SpeechRecognition || window.webkitSpeechRecognition)?"browser":"manual"),[listening,listen]=useState(false),[message,tell]=useState("");
  const [position,move]=useState(0),[review,remember]=useState(null);
  const [reveal,setReveal]=useState(true);
  const cancel=useRef(null),current=useRef(null),strip=useRef(null);
  const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition;
  const local=Recognition && "processLocally" in Recognition.prototype;
  useEffect(()=>()=>cancel.current?.(),[]);
  useEffect(()=>{
    if(!current.current)return;
    const rect=current.current.getBoundingClientRect();
    if(rect.top<70 || rect.bottom>(strip.current?.getBoundingClientRect().top ?? window.innerHeight)-8)
      current.current.scrollIntoView({block:"center",behavior:"instant"});
  },[position,mode,reveal]);
  if(error || (data && !words))return <div role="alert">Word positions unavailable. <button className="qp-primary" onClick={retry}>Retry</button></div>;
  if(!words)return <p role="status">Loading the selected passage…</p>;
  function jump(index){
    cancel.current?.();
    move(index);remember(null);tell("");
  }
  function start(){
    if(listening || mode==="manual" || document.hidden)return;
    listen(true);tell("Listening for a clear phrase…");remember(null);
    try{
      cancel.current=startFollowing({Recognition,words,initial:position,local:mode==="local",
        onPosition:(from,to)=>{
          move(to);remember([from,to-1]);
          tell("Phrase matched. Continue reciting.");
        },onStop:reason=>{listen(false);tell(reason);}});
    }catch{listen(false);tell("This speech mode is unavailable. You can follow manually.");}
  }
  const active=words[position],finished=!active;
  const label=w=>w.key+" · word "+w.pos;
  return <>
    <div className="qp-banner">
      <label>Follow mode<select disabled={listening} value={mode} onChange={e=>{choose(e.target.value);tell("");}}>
        <option value="manual">Manual · no microphone</option>
        {token && <option value="clip">Record a phrase · Arabic</option>}
        {local && <option value="local">On-device Arabic · experimental</option>}
        {Recognition && <option value="browser">Browser Arabic · experimental</option>}
      </select></label>
      {mode==="clip" && token?<Suspense fallback={<p>Opening recorder…</p>}>
        {!finished && <Clip key={position} token={token} lang="ar" phrase done={text=>{
          const to=exactPhraseEnd(words,position,text);
          if(to===position){tell("No unique match at this word. Discard and try again.");return true;}
          remember([position,to-1]);move(to);
          tell(to===words.length?"End of selection.":"Phrase matched. Continue reciting.");
          return true;
        }}/>}
      </Suspense>:mode==="manual"?<p>Tap a word or use the arrows to move your place. {(!Recognition) && "This browser doesn’t offer live speech recognition."}</p>:
        <p>{mode==="browser"?"Your browser may send audio to its speech provider.":"Requires an installed Arabic language pack. No network fallback."} Start listening enables the microphone for up to two minutes. Recite a short phrase. A single word can finish the selection. Only a confident, unique phrase at your position moves the cursor. This cannot assess pronunciation or Tajweed.</p>}
    </div>
    {mode!=="manual" && <label className="qf-reveal"><input type="checkbox" checked={reveal} onChange={e=>setReveal(e.target.checked)}/> Reveal the Arabic as I recite</label>}
    {mode!=="manual" && reveal && !position && <p className="qf-prompt">Start at {words[0].key}. Matched Arabic will appear here. Uncheck the box to read along.</p>}
    <div className="ql-ar qf-passage" dir="rtl" lang="ar" aria-live="polite">
      {words.slice(0,mode==="manual" || !reveal?words.length:position).map((w,i)=><span key={w.id} ref={mode!=="manual" && reveal && i===position-1?current:null}
        className={review && i>=review[0] && i<=review[1]?"qf-heard":undefined}>
        <button aria-current={i===position?"location":undefined} ref={i===position?current:null}
          aria-label={w.form+" "+w.key+" ("+w.pos+")"} onClick={()=>jump(i)}>{w.form}</button>
        {words[i+1]?.key!==w.key && <bdi dir="ltr">{w.key}</bdi>}{" "}
      </span>)}
    </div>
    <div className="qf-strip" ref={strip}>
      <strong>{finished?"End of selection":label(active)+" · "+(position+1)+"/"+words.length}</strong>
      <div className="qp-actions">
        <button aria-label="Previous word" disabled={!position} onClick={()=>jump(position-1)}><ChevronLeft/></button>
        {finished?<button className="qp-primary" onClick={()=>jump(0)}>Start again</button>:
          (mode==="manual"||mode==="clip")?<button onClick={()=>jump(0)}>Restart</button>:
          listening?<button className="qp-primary" onClick={()=>cancel.current?.()}><Square/>Stop</button>:
          <button className="qp-primary" onClick={start}><Mic/>Start listening</button>}
        <button aria-label="Next word" disabled={finished || (mode!=="manual" && reveal)} onClick={()=>jump(position+1)}><ChevronRight/></button>
      </div>
      <small role="status">{message}</small>
    </div>
    {review && <p>Last matched phrase from {label(words[review[0]])} to {label(words[review[1]])}.</p>}
    <Link className="ql-ref" to={reader((active || words.at(-1)).key)}>Read in context →</Link>
    <p>Quran Foundation · Imla’i word text. Position stays in this session.</p>
  </>;
}

function Follow({reference}){
  const [initial,ayah]=validKey(reference)?reference.split(":").map(Number):[1,1];
  const [s,setSurah]=useState(initial),[first,begin]=useState(ayah),[last,end]=useState(Math.min(counts[initial-1],ayah+2));
  const {data}=useResource("packs?english=false");
  const numbers=(from,to)=>Array.from({length:to-from+1},(_,i)=><option key={i}>{from+i}</option>);
  return <>
    <div className="qf-range">
      <label>Surah<select value={s} onChange={e=>{
        const value=Number(e.target.value);setSurah(value);begin(1);end(Math.min(3,counts[value-1]));
      }}>{counts.map((_,i)=><option value={i+1} key={i}>{i+1} {data?.chapters?.[i]?.title}</option>)}</select></label>
      <label>From<select value={first} onChange={e=>{
        const n=Number(e.target.value);begin(n);end(Math.min(n+9,Math.max(n,last)));
      }}>{numbers(1,counts[s-1])}</select></label>
      <label>Through<select value={last} onChange={e=>end(Number(e.target.value))}>{numbers(first,Math.min(counts[s-1],first+9))}</select></label>
    </div>
    <FollowPassage {...{s,first,last}} key={[s,first,last].join(":")}/>
  </>;
}

export default function QuranListening(){
  const [params]=useSearchParams();
  const follow=params.get("tab")==="follow";
  const owner=useAuth()?.user?.id;
  return <section className="qp ql qf">
    <header><Link to="/quran"><ArrowLeft/> Quran</Link><small>Quran Foundation</small></header>
    <h1>{follow?"Follow my recitation":"Find a verse"}</h1>
    <nav className="ql-tabs" aria-label="Recitation tools">
      <Link to="?tab=find" aria-current={!follow?"page":undefined}><Search/>Find a verse</Link>
      <Link to="?tab=follow" aria-current={follow?"page":undefined}><AudioLines/>Follow my recitation</Link>
    </nav>
    {follow?<Follow reference={params.get("ref")} key={(owner||"guest")+params.toString()}/>:<FindVerse key={owner||"guest"}/>}
  </section>;
}
