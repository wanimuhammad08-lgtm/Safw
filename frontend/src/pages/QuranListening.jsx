import {validKey} from "../components/quran/studyData";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ArrowLeft,AudioLines,Mic,Search} from "lucide-react";
import SpokenPhrase from "../components/quran/SpokenPhrase";
import {API} from "../lib/api";
import {useAuth} from "../context/AuthContext";
import {useResource} from "../components/quran/library";
const Follow=lazy(()=>import("../components/quran/FollowReader.jsx"));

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

export default function QuranListening(){
  const [params]=useSearchParams();
  const follow=params.get("tab")==="follow";
  const owner=useAuth()?.user?.id;
  if(follow)return <Suspense fallback={<p role="status">Opening the Mushaf…</p>}><Follow reference={params.get("ref")} key={(owner||"guest")+params.toString()}/></Suspense>;
  return <section className="qp ql qf">
    <header><Link to="/quran"><ArrowLeft/> Quran</Link><small>Quran Foundation</small></header>
    <h1>Find a verse</h1>
    <nav className="ql-tabs" aria-label="Recitation tools">
      <Link to="?tab=find" aria-current={!follow?"page":undefined}><Search/>Find a verse</Link>
      <Link to="?tab=follow" aria-current={follow?"page":undefined}><AudioLines/>Follow my recitation</Link>
    </nav>
    <FindVerse key={owner||"guest"}/>
  </section>;
}
