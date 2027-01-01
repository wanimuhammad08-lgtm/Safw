import {useEffect,useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ChevronLeft,ChevronRight,Minus,Plus,Square,Volume2} from "lucide-react";
import lessons from "./books/words.json";
import recordings from "./books/wordRecordings.json";
import {wordPath} from "./wordAudio";
import pronunciations from "./books/pronunciations.json";

const storageKey="safw:books:al-hidaya:2025";
const valid=n=>Number.isInteger(n) && n>=1 && n<=lessons.length;
function savedWord(){
  try{
    const n=Number(localStorage.getItem(storageKey));
    if(valid(n))return n;
  }catch{/* optional */}
  return 1;
}

// Use the isolated headword. A verse may contain a different inflection or a prefix.
function Pronunciation({word,latin,reference}){
  const [chapter,verse,position]=reference?.split(":")||[];
  const source=reference?"Quran.com · "+chapter+":"+verse+" · Word "+position:"Synthesized Arabic";
  const current=useRef(null);
  const [fallback,showFallback]=useState(false);
  const [status,setStatus]=useState("idle");
  function release(){
    const clip=current.current;
    if(!clip)return;
    current.current=null;
    clip.onended=clip.onerror=clip.onplaying=null;
    clip.pause();
    clip.removeAttribute("src");
    clip.load();
  }
  useEffect(()=>release,[]);

  function toggle(local=false){
    if(current.current){
      release();
      setStatus("idle");
      return;
    }
    const file=pronunciations[word];
    if(!file || typeof Audio==="undefined"){
      setStatus("error");
      return;
    }
    showFallback(local);
    const clip=new Audio();
    current.current=clip;
    function finish(next){
      if(current.current!==clip)return;
      release();
      setStatus(next);
    }
    clip.onended=()=>finish("idle");
    clip.onerror=()=>finish("error");
    clip.onplaying=()=>{if(current.current===clip)setStatus("playing");};
    setStatus("loading");
    clip.src=reference && !local
      ?"https://audio.qurancdn.com/"+wordPath(chapter+":"+verse,Number(position))
      :"/word-audio/v1/"+file+".mp3";
    try{clip.play()?.catch(clip.onerror);}
    catch{finish("error");}
  }
  const active=status==="loading" || status==="playing";
  return <>
    <button type="button" className="wb-speak" data-state={status} onClick={()=>toggle()}
      aria-label={(active?"Stop":"Play")+" pronunciation of "+latin}
      title={active?"Stop pronunciation":"Hear this word · "+source}>
      {active?<Square aria-hidden="true" fill="currentColor"/>:<Volume2 aria-hidden="true"/>}
    </button>
    <small className="wb-source">{fallback && active?"Synthesized Arabic":source}</small>
    {status==="error" && <small role="alert">Couldn’t play this word. Tap the speaker to retry.
      {reference && <button type="button" onClick={()=>toggle(true)}>Play synthesized Arabic instead</button>}
    </small>}
  </>;
}

function Example({lesson,example}){
  const {ref,arabic,english,roman}=example;
  return <section className="wb-example" aria-label={"Quran "+ref}>
    <div className="ql-ar" lang="ar" dir="rtl">{arabic.map((word,i)=>
      <span key={i}>{example.focus.includes(i+1)?<mark>{word}</mark>:word}{" "}</span>)}</div>
    <Link to={"/quran/"+ref.replace(":","#ayah=")}>Quran {ref}{[1,2,107].includes(lesson.n)?" · excerpt":""} →</Link>
    <div className="wb-translation">
      <small>English{lesson.n===90?" · Saheeh International":""}</small>
      <p lang="en">{english}</p>
    </div>
    <div className="wb-translation">
      <small>Roman Urdu{[188,412,439].includes(lesson.n)?" · Abul Ala Maududi":""}</small>
      <p lang="ur-Latn">{roman}</p>
    </div>
  </section>;
}
export default function WordBook(){
  const [params,change]=useSearchParams();
  const [initial]=useState(savedWord);
  const n=Number(params.get("word"));
  const number=valid(n)?n:initial;
  const item=lessons[number-1];
  const [size,scale]=useState(18);
  const start=useRef(null);
  function go(value){
    if(!valid(value))return;
    const next=new URLSearchParams(params);
    next.set("word",String(value));
    change(next,{replace:true,preventScrollReset:true});
    try{localStorage.setItem(storageKey,String(value));}catch{/* optional */}
    window.scrollTo(0,0);
  }
  return <div className="wb">
    <nav aria-label="Word controls" className="wb-turn">
      <button aria-label="Previous word" disabled={number===1} onClick={()=>go(number-1)}><ChevronLeft/></button>
      <select aria-label="Choose word" value={number} onChange={e=>go(Number(e.target.value))}>
        {lessons.map(x=><option key={x.n} value={x.n}>#{x.n} · {x.latin}</option>)}
      </select>
      <button aria-label="Next word" disabled={number===lessons.length} onClick={()=>go(number+1)}><ChevronRight/></button>
      <div className="bk-size">
        <button aria-label="Smaller lesson text" disabled={size<=14} onClick={()=>scale(size-2)}><Minus/></button>
        <button aria-label="Larger lesson text" disabled={size>=32} onClick={()=>scale(size+2)}><Plus/></button>
      </div>
    </nav>
    <article className="wb-lesson" style={{fontSize:size}} aria-label={"Word "+number+" of "+lessons.length}
      onTouchStart={e=>{start.current=e.touches.length===1?e.touches[0]:null;}}
      onTouchCancel={()=>{start.current=null;}}
      onTouchEnd={e=>{
        const first=start.current;start.current=null;
        if(!first || !e.changedTouches.length || window.getSelection()?.toString())return;
        const dx=e.changedTouches[0].clientX-first.clientX,dy=e.changedTouches[0].clientY-first.clientY;
        if(Math.abs(dx)>65 && Math.abs(dx)>2*Math.abs(dy))go(number+(dx<0?1:-1));
      }}>
      <div className="wb-head" aria-live="polite">
        <div className="wb-term">
          <h2><span className="ql-ar" lang="ar" dir="rtl">{item.word}</span> {item.latin}</h2>
          <Pronunciation key={number} word={item.word} latin={item.latin} reference={recordings[number]}/>
        </div>
        <strong>{item.meaning}</strong>
        <div>{item.grammar} · Workbook count {item.count.toLocaleString("en")}</div>
      </div>
      {item.examples.map(example=><Example key={example.ref} example={example} lesson={item}/>)}
      <footer>
        <div><span>Word {number} of {lessons.length}</span><strong>{item.coverage.toFixed(2)}% in workbook</strong></div>
        <progress aria-label="Word position" value={number} max={lessons.length}/>
      </footer>
    </article>
  </div>;
}
