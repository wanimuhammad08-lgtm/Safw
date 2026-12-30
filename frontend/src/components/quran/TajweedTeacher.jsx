import {useEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,Volume2,Square} from "lucide-react";
import {qurancom} from "../../lib/qurancom";
import {audioUrl,plain,preferences} from "./reader";
import {counts,adjacent} from "./studyData";
import {wordRules} from "./guideIndex";
import PlayAyah from "./PlayAyah";
import {teacherWords} from "./teacherWords";

export default function TajweedTeacher(){
  const [key,go]=useState("1:1"),[index,select]=useState(0),[list,catalog]=useState([]);
  const [s,n]=key.split(":").map(Number);
  const [response,load]=useState(null),[attempt,retry]=useState(0);
  const [status,tell]=useState(""),[playing,play]=useState(false);
  const [repeat,cycles]=useState(1),[speed,rate]=useState(1);
  const audio=useRef(null);
  const words=response?.key===key?response.words:null;
  const current=words?.[index];
  useEffect(()=>{qurancom.chapters().then(catalog).catch(()=>{});},[]);
  useEffect(()=>{
    const controller=new AbortController();
    qurancom.teacherVerse(key,controller.signal).then(rows=>{
      if(!controller.signal.aborted)load({key,words:teacherWords(rows)});
    }).catch(()=>{if(!controller.signal.aborted)load({key,error:true});});
    return ()=>{controller.abort();const a=audio.current;audio.current=null;a?.pause();};
  },[key,attempt]);
  function stop(){
    const player=audio.current;
    audio.current=null;player?.pause();play(false);tell("");
  }
  function change(k){if(k){stop();select(0);go(k);}}
  function listen(i,continuous=false){
    stop();select(i);
    if(!words[i].audio_url){tell("This word has no separate recording. Listen to the full ayah below.");return;}
    const a=new Audio(audioUrl(words[i].audio_url,true));
    audio.current=a;
    a.playbackRate=speed;
    let left=repeat;
    function fail(){if(audio.current===a){stop();tell("Word audio unavailable. Try again or listen to the ayah.");}}
    a.onerror=fail;
    a.onended=()=>{
      if(audio.current!==a)return;
      if(--left>0){a.currentTime=0;a.play().catch(fail);}
      else if(continuous && i+1<words.length)listen(i+1,true);
      else stop();
    };
    play(true);a.play().catch(fail);
  }
  return <section className="bk teacher">
    <div className="teach-select">
      <label>Surah<select value={s} onChange={e=>change(e.target.value+":1")}>
        {counts.map((_,i)=><option value={i+1} key={i}>{i+1}. {list[i]?.englishName||"Surah "+(i+1)}</option>)}
      </select></label>
      <label>Ayah<select value={n} onChange={e=>change(s+":"+e.target.value)}>
        {Array.from({length:counts[s-1]},(_,i)=><option key={i}>{i+1}</option>)}
      </select></label>
    </div>
    <p>Tap any word to hear it. For rules that join words, listen to the full ayah as well.</p>
    {!current?(response?.key===key && response.error?<button onClick={()=>{load(null);retry(i=>i+1);}}>Retry verse</button>:<p role="status">Opening {key}…</p>):<>
      <div className="teach-words" lang="ar" dir="rtl">
        {words.map((w,i)=><button key={w.id} aria-label={w.text_uthmani+" · "+w.position} aria-pressed={i===index} onClick={()=>listen(i)}>
          {w.parts.map(([str,tags],j)=>tags.length?<mark key={j} data-rule={tags[0]}>{str}</mark>:str)}
        </button>)}
      </div>
      <section className="teach-note">
        <div className="bk-step">
          <button disabled={!index} aria-label="Previous word" onClick={()=>listen(index-1)}><ChevronLeft/></button>
          <strong>Word {index+1} / {words.length}</strong>
          <button disabled={index===words.length-1} aria-label="Next word" onClick={()=>listen(index+1)}><ChevronRight/></button>
        </div>
        <button lang="ar" dir="rtl" className="teach-current" onClick={()=>listen(index)}>{current.text_uthmani}<Volume2/></button>
        <p>{[current.transliteration?.text,plain(current.translation?.text)].filter(Boolean).join(" · ")}</p>
        {current.rules.map(tag=>{
          const rule=wordRules.find(r=>r[0]===tag);
          return rule?<p key={tag}><strong>{rule[1]}</strong> · {rule[2]}</p>:null;
        })}
        {!current.rules.length && <small>No rule label supplied for this word.</small>}
      </section>
      <div className="teach-select">
        <label>Repeat each word<select value={repeat} onChange={e=>{stop();cycles(+e.target.value);}}>{[1,2,3,5].map(v=><option key={v} value={v}>{v}×</option>)}</select></label>
        <label>Speed<select value={speed} onChange={e=>{stop();rate(+e.target.value);}}>{[.65,.8,1].map(v=><option key={v} value={v}>{v}×</option>)}</select></label>
      </div>
      <div className="sg-focus">
        <button onClick={()=>playing?stop():listen(index,true)}>{playing?<><Square/>Stop</>:"Play from here"}</button>
        <PlayAyah key={key} verse={key} reciter={preferences().reciter} beforePlay={stop} interrupt={playing}/>
      </div>
      <p role="status">{status}</p>
    </>}
    <div className="bk-step"><button disabled={!adjacent(key,-1)} onClick={()=>change(adjacent(key,-1))}>Previous ayah</button>
      <strong>{key}</strong><button disabled={!adjacent(key,1)} onClick={()=>change(adjacent(key,1))}>Next ayah</button></div>
    <small>Quran Foundation · Word audio and Tajweed annotations</small>
  </section>;
}
