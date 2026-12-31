import {useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {ChevronLeft,ChevronRight,Minus,Plus} from "lucide-react";
import lessons from "./books/words.json";

const storageKey="safw:books:al-hidaya:2025";
const valid=n=>Number.isInteger(n) && n>=1 && n<=lessons.length;
function savedWord(){
  try{
    const n=Number(localStorage.getItem(storageKey));
    if(valid(n))return n;
  }catch{/* optional */}
  return 1;
}

const base=text=>text.normalize("NFKD").replace(/[\p{M}ـ\s]/gu,"").replace(/ٱ/g,"ا").replace(/ى/g,"ي");
function Example({lesson,example}){
  const {ref,arabic,english,roman}=example;
  return <section className="wb-example" aria-label={"Quran "+ref}>
    <div className="ql-ar" lang="ar" dir="rtl">{arabic.map((word,i)=>
      <span key={i}>{base(word)===base(lesson.word)?<mark>{word}</mark>:word}{" "}</span>)}</div>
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
        <h2><span className="ql-ar" lang="ar" dir="rtl">{item.word}</span> {item.latin}</h2>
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
