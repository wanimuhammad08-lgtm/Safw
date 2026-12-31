import {useEffect,useRef,useState} from "react";
import {useSearchParams} from "react-router-dom";
import {ChevronLeft,ChevronRight,Minus,Plus} from "lucide-react";
import chapters from "./books/stories.json";

const storageKey="safw:books:stories";
function initial(){
  try{
    const n=Number(localStorage.getItem(storageKey));
    if(Number.isInteger(n)&&n>=7&&n<=110)return n;
  }catch{/* optional */}
  return 7;
}
function remember(n){
  try{localStorage.setItem(storageKey,String(n));}catch{/* optional */}
}
function StoryText({story,index,size,restore}){
  const body=useRef(null);
  useEffect(()=>{
    const nodes=Array.from(body.current.children);
    const {anchors,start}=story;
    const target=nodes[anchors[restore-start]];
    if(restore>start && target)target.scrollIntoView({block:"start"});
    const track=()=>{
      const offset=anchors.findLastIndex(i=>nodes[i].getBoundingClientRect().top<innerHeight*.35);
      if(offset>=0)remember(start+offset);
    };
    let raf=0;
    const scroll=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;track();});};
    window.addEventListener("scroll",scroll,{passive:true});
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener("scroll",scroll);};
  },[story,restore]);
  return <article className="bk-body" aria-label={story.title} style={{fontSize:size}}>
    <div className="bk-title">
      <small>Story {index+1} of {chapters.length}</small>
      <h2>{story.title}</h2>
    </div>
    <p className="bk-opening">In the Name of Allah, Most Gracious, Most Merciful</p>
    <div ref={body}>{story.paragraphs.map((text,i)=>{
      const Tag=text.length<100 && (/^(The First Crime on Earth|The Related Hadith|A Very Important Question:)$/.test(text) || /^(Was He|Why was he|Is Al-Khadir|Al-Khadir's Name).+\?$/.test(text))?"h3":"p";
      return <Tag key={i}>{text.split(/([¹²])/u).map((part,j)=>j%2
        ?<a key={j} href={"#note-"+part} className="bk-note" aria-label={"Note "+(part==="¹"?1:2)}>{part}</a>
        :part)}</Tag>;
    })}</div>
    {!!story.notes.length && <section className="bk-notes" aria-label="Notes">
      <h3>Notes</h3>
      {story.notes.map((note,i)=><p id={"note-"+(i?"²":"¹")} key={i}><strong>{i+1}.</strong> {note}</p>)}
    </section>}
  </article>;
}
export default function BookText(){
  const [params,change]=useSearchParams();
  const [saved]=useState(initial);
  const [size,scale]=useState(18);
  const n=Number(params.get("story"));
  const linked=Number.isInteger(n) && n>=1 && n<=chapters.length;
  const index=linked?n-1:chapters.findLastIndex(ch=>ch.start<=saved);
  const story=chapters[index];
  function go(i){
    if(!chapters[i])return;
    const next=new URLSearchParams(params);
    next.set("story",String(i+1));
    change(next,{replace:true,preventScrollReset:true});
    remember(chapters[i].start);
    window.scrollTo(0,0);
  }
  return <div className="bk">
    <div className="bk-chooser">
      <select aria-label="Story" value={index} onChange={e=>go(Number(e.target.value))}>
        {chapters.map(({title},i)=><option key={title} value={i}>{i+1}. {title}</option>)}
      </select>
      <div className="bk-size" role="group" aria-label="Text size">
        <button aria-label="Smaller book text" disabled={size<=14} onClick={()=>scale(size-2)}><Minus/></button>
        <button aria-label="Larger book text" disabled={size>=32} onClick={()=>scale(size+2)}><Plus/></button>
      </div>
    </div>
    <StoryText key={index} story={story} index={index} size={size} restore={linked?story.start:saved}/>
    <nav className="bk-step" aria-label="Change story">
      <button disabled={!index} onClick={()=>go(index-1)}><ChevronLeft/>Previous</button>
      <span>{index+1} / {chapters.length}</span>
      <button disabled={index===chapters.length-1} onClick={()=>go(index+1)}>Next story<ChevronRight/></button>
    </nav>
  </div>;
}
