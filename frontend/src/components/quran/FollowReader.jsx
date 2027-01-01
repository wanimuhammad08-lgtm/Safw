import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {Bookmark,BookmarkCheck,ChevronDown,ChevronLeft,ChevronRight,ChevronsLeft,SlidersHorizontal,ArrowLeft,Volume2,RotateCcw} from "lucide-react";
import PlayAyah from "./PlayAyah";
import ReciteButton from "./ReciteButton";
import {qurancom} from "../../lib/qurancom";
import {useAuth} from "../../context/AuthContext";
import {preferences,audioUrl} from "./reader";
import {validKey} from "./studyData";
import {pageFor,pageRows,firstKey,juzFor} from "./practicePages";
import {listenToPage,listenWithReplay,inspectPhrase} from "./recite";
import RecitationPage from "./RecitationPage";
import {Sheet,Chapters,Review,Similar,WordActions} from "./RecitationPanels";
import "./recitation.css";

const Clip=lazy(()=>import("./VoiceClip.jsx"));
const cache=new Map();
function getPage(page){
  if(!cache.has(page)){
    const promise=qurancom.recitationPage(page).then(rows=>pageRows(page,rows)).catch(error=>{cache.delete(page);throw error;});
    if(cache.size>=6)cache.delete(cache.keys().next().value);
    cache.set(page,promise);
  }
  return cache.get(page);
}
function readLocal(key){
  try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}
}
function elapsed(ms){
  const sec=Math.floor(ms/1000);
  return String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");
}
function Clock({time,start}){
  const [now,tick]=useState(Date.now);
  useEffect(()=>{
    if(!start)return;
    const id=setInterval(()=>tick(Date.now()),500);
    return ()=>clearInterval(id);
  },[start]);
  return <time>{elapsed(time+(start?Math.max(0,now-start):0))}</time>;
}
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
const local=Recognition && "processLocally" in Recognition.prototype;
const titles={settings:"Practice settings",jump:"Choose a passage",review:"Review differences",word:"Verse tools",similar:"Similar phrases",clip:"Record a phrase"};
export default function Recitation({reference}){
  const auth=useAuth();
  const token=auth?.session?.access_token;
  const storageKey="safw:recitation:1:"+(auth?.user?.id||"guest");
  const [stored,save]=useState(()=>readLocal(storageKey));
  const [prefs]=useState(preferences);
  const [settings,configure]=useState(()=>({size:36,script:prefs.script,hidden:true,correction:true,similar:false,highlight:true,history:false,...stored.settings}));
  const mode=[Recognition && "browser",local && "local",token && "clip","manual"].filter(Boolean).includes(settings.mode)
    ? settings.mode : Recognition?"browser":token?"clip":"manual";
  const correction=useRef(null),[problem,flag]=useState(null);
  const [page,changePage]=useState(()=>pageFor(reference));
  const [data,load]=useState(null),[names,catalog]=useState([]);
  const [position,setPosition]=useState(0),[peek,hint]=useState(0),[preview,previewSet]=useState(0);
  const [modal,panel]=useState(""),[focus,select]=useState(null);
  const [issues,review]=useState([]),[matches,add]=useState(0);
  const [message,tell]=useState(""),[error,fail]=useState(false),[retry,reload]=useState(0);
  const [bismillah,intro]=useState("");
  // Page 2 can be ready before the separate request for 1:1. A running
  // recognizer must see the verified preface as soon as it arrives.
  const prelude=useRef("");
  const [time,total]=useState(0),[start,began]=useState(0);
  const recordings=useRef(new Set()),mounted=useRef(false),session=useRef(0);
  const [latest,saveReplay]=useState(""),[replay,record]=useState(false),[uncertain,compare]=useState(null);
  const hasReplay=!!(window.MediaRecorder && navigator.mediaDevices?.getUserMedia);
  const carry=useRef(""),speech=useRef(""),starting=useRef(true);
  const [heard,showHeard]=useState("");
  const [checking,check]=useState(null);
  // Keep just the latest phrase in memory, separate from the Mushaf and review history.
  function displaySpeech(text,final=false){
    const tail=(speech.current+" "+text).trim().split(/\s+/u).slice(-10).join(" ").slice(-160);
    if(final)speech.current=tail;
    showHeard(tail);
  }
  function clearSpeech(){
    carry.current="";speech.current="";showHeard("");
  }
  const mic=useRef(null),timer=useRef(0),cursor=useRef({}),target=useRef(validKey(reference)?[reference,1]:null);
  const bookmarks=(stored.bookmarks||[]).filter(validKey),recent=(stored.recent||[]).filter(validKey);
  const history=(stored.history||[]).filter(x=>validKey(x.key));
  const listening=!!start;
  const word=data?.words[position]||data?.words.at(-1);
  const active=word?.key||firstKey(page);
  const current=Number(active.split(":")[0]);
  const live=issues.filter(x=>!x.removed);
  const marks=new Map();
  if(settings.highlight)for(const x of [...(settings.history?history:[]),...live]){
    const key=x.key+":"+x.pos;
    marks.set(key,(marks.get(key)||0)+1);
  }
  useEffect(()=>{
    try{localStorage.setItem(storageKey,JSON.stringify({...stored,settings}));}
    catch{tell("Practice preferences could not be saved on this device.");}
  },[stored,settings,storageKey]);
  useEffect(()=>{
    let alive=true;
    const clips=recordings.current;mounted.current=true;
    qurancom.chapters().then(rows=>{if(alive)catalog(rows);}).catch(()=>{});
    getPage(1).then(p=>{
      if(!alive)return;
      prelude.current=p.words.filter(w=>w.key==="1:1").map(w=>w.arabic).join(" ");
      intro(prelude.current);
    }).catch(()=>{});
    return ()=>{mounted.current=false;alive=false;correction.current?.pause();mic.current?.();for(const url of clips)URL.revokeObjectURL(url);clips.clear();};
  },[]);
  useEffect(()=>{
    let alive=true;
    fail(false);
    getPage(page).then(result=>{
      if(!alive)return;
      const index=cursor.current.page===page && !target.current?cursor.current.index:target.current?result.words.findIndex(w=>w.key===target.current[0] && w.pos===target.current[1]):0;
      if(index<0)throw Error();
      target.current=null;
      cursor.current={page,words:result.words,index};
      load(result);setPosition(index);
      if(page<604)getPage(page+1).then(next=>{
        if(alive)cursor.current.next=next;
      }).catch(()=>{});
    }).catch(()=>{if(alive)fail(true);});
    return ()=>{alive=false;};
  },[page,retry]);
  function stop(){
    correction.current?.pause();correction.current=null;mic.current?.();mic.current=null;previewSet(0);
  }
  function jump(key,pos=1){
    if(!validKey(key))return;
    stop();clearSpeech();panel("");hint(0);tell("");compare(null);flag(null);
    target.current=[key,pos];load(null);changePage(pageFor(key));reload(x=>x+1);
    window.scrollTo(0,0);
  }
  function turn(dir){if(page+dir>=1 && page+dir<=604)jump(firstKey(page+dir));}
  function open(kind){
    stop();clearSpeech();panel(kind);
  }
  function remember(key){
    save(prev=>({...prev,recent:[key,...(prev.recent||[]).filter(k=>k!==key)].slice(0,4)}));
  }
  function bookmark(key){
    save(prev=>({...prev,bookmarks:bookmarks.includes(key)?bookmarks.filter(k=>k!==key):[key,...bookmarks]}));
  }
  function patch(id,value){
    configure(prev=>({...prev,[id]:value}));
  }
  function change(index,update){
    const edited={...issues[index],...update};
    review(old=>old.map((row,i)=>i===index?edited:row));
    if(edited.removed && edited.id===problem?.id)flag(null);
    if(settings.history && "removed" in update)save(prev=>({...prev,history:update.removed?
      (prev.history||[]).filter(row=>row.id!==edited.id):[historyRow(edited),...(prev.history||[])].slice(0,200)}));
  }
  function historyRow({id,key,pos,kind,date}){return {id,key,pos,kind,date};}
  function advance(count,automatic=true){
    const at=cursor.current;
    at.index+=count;
    if(automatic && at.index>=at.words.length && at.next){
      const next=at.next;
      const index=at.index-at.words.length;
      cursor.current={page:next.page,words:next.words,index};
      target.current=null;
      setPosition(index);hint(0);load(next);changePage(next.page);
      window.scrollTo(0,0);
    }else setPosition(at.index);
  }
  function selection(){
    const at=cursor.current;
    return [...at.words.slice(at.index),...(at.next?.words||[])];
  }
  function storeRecording(blob){
    const recording=URL.createObjectURL(blob);
    recordings.current.add(recording);
    saveReplay(recording);
    if(recordings.current.size>3){
      const oldest=recordings.current.values().next().value;
      URL.revokeObjectURL(oldest);recordings.current.delete(oldest);
      const expire=row=>row?.recording===oldest?{...row,recording:null}:row;
      review(rows=>rows.map(expire));compare(expire);
    }
    return recording;
  }
  function pronounce(source){
    correction.current?.pause();
    if(!source)return;
    if(typeof Audio==="undefined")return;
    const player=new Audio(audioUrl(source,true));
    correction.current=player;
    function failed(error){
      if(!mounted.current || correction.current!==player)return;
      if(error?.name==="NotAllowedError"){
        tell("Tap Listen to hear the correct word.");
        return;
      }
      flag(row=>row?.source===source?{...row,source:null}:row);
      tell("Word audio unavailable. Listen to the full ayah instead.");
    }
    player.onerror=failed;
    player.play()?.catch(failed);
  }
  function accept(text,clip=null,weak=false){
    const next=selection();
    displaySpeech(text,true);
    const result=inspectPhrase(next,(clip?"":carry.current)+" "+text,prelude.current,!!clip || starting.current);
    carry.current=clip?"":result?.carry||"";
    previewSet(0);check(null);compare(null);
    if(!result){
      if(clip)storeRecording(clip);
      return "Couldn’t confirm the phrase. Repeat the highlighted word.";
    }
    const {count,problem:issue}=result;
    if(!result.carry || count)starting.current=false;
    if(count){
      add(n=>n+count);
      remember(next[count-1].key);
      advance(count);
    }
    if(issue){
      const stamp=Date.now();
      const item={...issue,...(weak?{pending:true}:{}),date:stamp,id:stamp+"-"+session.current,session:clip?null:session.current,
        recording:clip?storeRecording(clip):undefined};
      if(item.pending)compare(item);
      else{
        review(prev=>[...prev,item]);
        if(settings.history)save(prev=>({...prev,history:[historyRow(item),...(prev.history||[])].slice(0,200)}));
      }
      flag(item);
      hint(0);
      // Stop recognition before playing the example so the mic cannot hear itself.
      if(settings.correction && item.source)queueMicrotask(()=>{
        if(mounted.current && !mic.current)pronounce(item.source);
      });
      return "Paused at "+item.key+" · Word "+item.pos+". Repeat from here.";
    }
    flag(null);
    if(result.carry){
      if(clip)return "Incomplete phrase. Repeat from this word.";
      tell("Listening for the rest…");
    }else tell("");
    if(cursor.current.index>=cursor.current.words.length)return "Page complete.";
  }
  function begin(){
    if(!data || mic.current || document.hidden)return;
    correction.current?.pause();correction.current=null;
    clearSpeech();starting.current=true;
    if(mode==="clip"){flag(null);panel("clip");return;}
    if(mode==="manual"){tell("Use the word and ayah hints to practice manually.");return;}
    panel("");flag(null);hint(0);tell("Listening…");
    const id=++session.current;
    function attach(blob){
      if(!mounted.current)return;
      const recording=storeRecording(blob);
      const update=row=>row?.session===id?{...row,recording,full:true}:row;
      review(rows=>rows.map(update));compare(update);
    }
    let waiting;
    const now=Date.now();timer.current=now;began(now);
    function finish(reason){
      clearTimeout(waiting);
      record(false);check(null);
      if(carry.current && (reason.startsWith("Listening ended") || reason==="Listening paused."))reason="Incomplete phrase. Tap the microphone and repeat from this word.";
      carry.current="";
      // React may run the updater after the session ref has been cleared.
      const duration=timer.current?Math.max(0,Date.now()-timer.current):0;
      total(n=>n+duration);
      timer.current=0;mic.current=null;began(0);previewSet(0);tell(reason);
    }
    try{
      const options={Recognition,local:mode==="local",onFinal:(text,weak)=>accept(text,null,weak),onStop:finish,
        onInterim:text=>{
          displaySpeech(text);
          const guess=text && inspectPhrase(selection(),carry.current+" "+text,prelude.current,starting.current);
          previewSet(guess?.count||0);
          // A provisional mismatch can change in the next speech event.
          // Keep the cursor here, without scoring or playing over the mic.
          clearTimeout(waiting);
          const issue=guess?.problem;
          check(issue && !issue.pending?issue:null);
          if(issue?.pending)waiting=setTimeout(()=>check(issue),750);
        }};
      const cancel=replay && hasReplay?listenWithReplay(options,attach):listenToPage(options);
      if(timer.current)mic.current=cancel;
    }catch{finish("Microphone unavailable. Try a different speech mode.");}
  }
  function reveal(whole){
    if(!word)return;
    const index=Math.max(position,peek);
    const next=data.words[index];
    if(!next)return;
    let end=index+1;
    if(whole)while(data.words[end]?.key===next.key)end++;
    if(mode==="manual"){advance(end-position,false);remember(next.key);}
    else hint(end);
  }
  const options=<label>Speech mode<select disabled={listening} value={mode} onChange={e=>{patch("mode",e.target.value);tell("");}}>
    {Recognition && <option value="browser">Live · browser Arabic</option>}
    {local && <option value="local">Live · on-device Arabic</option>}
    {token && <option value="clip">Record a phrase</option>}
    <option value="manual">Manual · no microphone</option>
  </select></label>;
  const totalWords=matches+live.length;
  const complete=data && position>=data.words.length;
  const noHint=!data || complete || !settings.hidden || peek>=data.words.length;
  return <section className="rc" aria-label="Recitation practice">
    <header className="rc-head">
      <Link to="/quran" aria-label="Back to Quran"><ArrowLeft/></Link>
      <button className="rc-title" aria-label="Choose a passage" onClick={()=>open("jump")}>
        <span><strong>{names[current-1]?.englishName||"Surah "+current} <ChevronDown/></strong>
        <small>Page {page} · Juz {juzFor(active)} · {active}</small></span>
      </button>
      <button aria-label="Bookmark current ayah" aria-pressed={bookmarks.includes(active)} onClick={()=>bookmark(active)}>{bookmarks.includes(active)?<BookmarkCheck/>:<Bookmark/>}</button>

      <button aria-label="Practice settings" onClick={()=>open("settings")}><SlidersHorizontal/></button>
    </header>
    <h1 className="sr-only">Recitation practice</h1>
    <div className="rc-stage">
      {data?<RecitationPage key={page} {...{data,chapterNames:names,script:settings.script,position,preview,peek,show:!settings.hidden,
        marks,similar:settings.similar,settings:{...settings,bismillah},turn,problem}}
        select={(w,hidden)=>{
          if(hidden){hint(Math.max(peek,w.at+1));return;}
          const chosen=w.end?data.words.find(z=>z.key===w.key):w;
          select(chosen);open("word");
        }}/>:
        error?<p role="alert">Couldn’t verify page {page}. <button onClick={()=>reload(x=>x+1)}>Retry</button></p>:<p role="status">Opening page {page}…</p>}
      <nav className="rc-pager" aria-label="Mushaf pages">
        <button aria-label="Next page" disabled={page===604} onClick={()=>turn(1)}><ChevronLeft/></button>
        <button aria-label="Choose page" onClick={()=>open("jump")}>{page}</button>
        <button aria-label="Previous page" disabled={page===1} onClick={()=>turn(-1)}><ChevronRight/></button>
      </nav>
    </div>
    <div className="rc-dock">
      {(listening || heard) && <div className="rc-heard">
        <span>{listening?"Hearing":"Heard"}</span>
        <div lang="ar" aria-label="Recognized speech" dir="auto">{heard || "…"}</div>
      </div>}
      {listening && checking && <div className="rc-checking" role="status">
        <span>Check word {checking.pos} · {checking.key}</span>
        <span>Recite next <b lang="ar" dir="rtl">{checking.expected}</b></span>
      </div>}
      {problem && <div className="rc-correct" role="alert">
        <div><strong>{problem.pending?"Check this word":problem.kind} · {problem.key}</strong><span>Recognized <b lang="ar" dir="rtl">{problem.heard}</b></span></div>
        <div><span>Recite next</span><b lang="ar" dir="rtl">{problem.expected}</b></div>
        {problem.source?<button aria-label="Listen to the correct word" onClick={()=>pronounce(problem.source)}><Volume2/>Listen</button>:
          <PlayAyah verse={problem.key} reciter={prefs.reciter}/>}
      </div>}
      <div className="rc-summary">
        <button className="rc-stat" onClick={()=>open("review")}>Review · {live.length}{uncertain?" + ?":""}</button>
        <button className="rc-stat" onClick={()=>open("review")}>{listening && preview?(matches+preview)+" heard":totalWords?Math.round(100*matches/totalWords)+"% matched":"0 words"}</button>
        <Clock time={time} start={start}/>
        <button className="rc-reset" aria-label="Restart this page" onClick={()=>jump(firstKey(page))}>Restart</button>
      </div>
      <div className="rc-tools">
        <button title="Reveal next word" aria-label="Reveal next word" disabled={noHint} onClick={()=>reveal(false)}><ChevronLeft/>Word</button>
        <button title="Reveal next ayah" aria-label="Reveal next ayah" disabled={noHint} onClick={()=>reveal(true)}><ChevronsLeft/>Ayah</button>
        {problem && <button aria-label="Retry this word" onClick={()=>{flag(null);compare(null);tell("Tap the microphone to repeat this word.");}}><RotateCcw/></button>}
        <ReciteButton listening={listening} finished={complete} disabled={!data || (complete && !listening && page===604)}
          manual={mode==="manual"} start={begin} stop={()=>mic.current?.finish()} next={()=>turn(1)}/>
      </div>
      <small role="status">{listening && preview?"Following · "+(data?.words[position+preview-1]?.key||active):message || (listening?"Listening…":complete?"Page complete.":mode==="manual"?"Manual practice · Use the hints.":"Tap the mic to recite from "+active+" · Word "+(word?.pos||1))} </small>
      {!listening && mode==="browser" && <small className="rc-privacy">Your browser may send speech to its recognition service.</small>}
      {!listening && mode==="clip" && <small className="rc-privacy">Tap to record. Review before sending to Safw and Groq.</small>}

    </div>
    {modal && <Sheet title={titles[modal]} close={()=>panel("")}>
      {modal==="settings" && <>
        {options}
        <label>Mushaf script<select value={settings.script} onChange={e=>patch("script",e.target.value)}>
          <option value="uthmani">Uthmani</option><option value="tajweed">Uthmani · Tajweed colors</option><option value="indopak">IndoPak</option>
        </select></label>
        <p>604-page layout. Longer lines scale to fit.</p>
        <div className="rc-options"><button disabled={settings.size<=22} onClick={()=>patch("size",settings.size-2)}>−</button>
          Max size {settings.size}<button disabled={settings.size>=52} onClick={()=>patch("size",settings.size+2)}>+</button></div>
        {[["hidden","Hide verses until I recite"],["correction","Play the correct word when paused"],["similar","Highlight repeated phrases"],["highlight","Highlight possible differences"],["history","Remember review references on this device"]].map(([k,label])=>
          <label key={k} className="rc-check">{label}<input type="checkbox" checked={settings[k]} onChange={e=>{patch(k,e.target.checked);hint(position);}}/></label>)}
        <p>Review stores up to 200 word positions. Audio and recognized text aren’t kept in history.</p>
        <p>Tap the microphone to start or pause. The words heard appear below the page. Recite short phrases, then pause briefly so the recognizer can check your words.</p>
        <p>{mode==="local"?"Requires an installed Arabic speech pack. No network fallback.":mode==="browser"?
          "Your browser may send audio to its speech service. Listening stops after two minutes or when you leave.":mode==="clip"?"Review a recording before sending it to Safw and Groq. Clips with possible differences stay available for replay until you leave this screen.":"Tap the arrows for word or ayah hints. No audio is captured."}</p>
        {hasReplay && (mode==="browser" || mode==="local") && <>
          <label className="rc-check">Replay my next session in Review<input type="checkbox" checked={replay} onChange={e=>record(e.target.checked)}/></label>
          {replay && <p>Records this full session for comparisons on this device. Keep up to three replays until you leave. Safw does not upload these replays.</p>}
        </>}
        <p>Practice stops on the first difference in a confirmed phrase. Automatic review compares words. It can miss or mishear speech and cannot grade pronunciation or Tajweed.</p>
        <button className="rc-primary" onClick={()=>panel("")}>Done</button>
      </>}
      {modal==="jump" && <Chapters list={names} go={jump} {...{bookmarks,recent,active}}/>}
      {modal==="clip" && token && <Suspense fallback={<p>Opening recorder…</p>}><Clip token={token} phrase includePreview autoRecord lang="ar" done={(text,blob)=>{
        const reason=accept(text,blob);if(reason)tell(reason);panel("");return true;
      }}/></Suspense>}
      {modal==="word" && <WordActions word={focus} go={jump} reciter={prefs.reciter} {...{bookmarks,bookmark}} compare={()=>panel("similar")}/>}
      {modal==="similar" && <Similar word={focus} words={data.words} go={jump}/>}
      {modal==="review" && <Review items={issues} latest={latest} uncertain={uncertain} dismiss={()=>{compare(null);flag(null);}} change={change} go={jump} reciter={prefs.reciter} history={history} erase={()=>save(prev=>({...prev,history:[]}))}/>}
    </Sheet>}
  </section>;
}
