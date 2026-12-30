import {useEffect,useMemo,useState} from "react";
import {ChevronLeft,ChevronRight,Minus,Plus} from "lucide-react";
import {stories,sciences} from "./guideIndex";

const books={
  stories:{author:"Ibn Katheer",id:"1V7JP8RzWwlopt6aSxUM7d0Rx7-afexNF",size:110,load:()=>import("./books/stories.json")},
  sciences:{author:"Ahmad von Denffer",id:"17u60HuO6Glq4iwJ9T7HX8wN6WuwRfocv",size:59,load:()=>import("./books/sciences.json")}
};
const chapters=["The Qur’an and Revelation","Transmission of the Qur’anic Revelation","The Qur’an in Manuscript and Print","Form, Language and Style","Understanding the Text","Interpreting the Text"];
function initial(kind,source){
  try{
    const n=Number(localStorage.getItem("safw:books:"+kind));
    if(Number.isInteger(n)&&n>0&&n<=source.size)return n;
  }catch{/* optional */}
  return kind==="stories"?7:1;
}
function highlighted(text,query){
  if(!query)return text;
  const parts=text.split(new RegExp("("+query.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&")+")","ig"));
  return parts.map((part,i)=>i%2?<mark key={i}>{part}</mark>:part);
}

export default function BookText({kind}){
  const source=books[kind],story=kind==="stories";
  const index=story?
    [["Title and contents",1],["Translator’s note",3],["Publisher’s note",5],["Biography of Ibn Katheer",6],
      ...stories.map(([name,page],i)=>[(i+1)+". "+name,page])]:
    [["Introduction",1],...sciences.map(([,page],i)=>[(i+1)+". "+chapters[i],page])];
  const [pages,fill]=useState(null),[error,fail]=useState(false);
  const [page,pick]=useState(()=>initial(kind,source)),[size,scale]=useState(18);
  const [query,search]=useState("");
  const term=query.trim().toLowerCase();
  const found=useMemo(()=>term && pages?pages.flatMap((ps,i)=>ps.some(p=>p.toLowerCase().includes(term))?[i+1]:[]):[],[pages,term]);
  const chapter=index.findLastIndex(([,n])=>n<=page);
  useEffect(()=>{
    let alive=true;
    source.load().then(({default:list})=>{
      if(list.length!==source.size || !list.every(p=>p.length))throw Error();
      if(alive)fill(list);
    }).catch(()=>{if(alive)fail(true);});
    return ()=>{alive=false;};
  },[source]);
  function go(n){
    if(!Number.isInteger(n)||n<1 || n>source.size)return;
    pick(n);
    try{localStorage.setItem("safw:books:"+kind,String(n));}catch{/* optional */}
    window.scrollTo(0,0);
  }
  return <div className="bk">
    <label>{story?"Story":"Chapter"}<select value={chapter} onChange={e=>go(index[+e.target.value][1])}>
      {index.map(([name],i)=><option key={name} value={i}>{name}</option>)}
    </select></label>
    <div className="bk-find">
      <input type="search" aria-label="Search book" placeholder="Search this book" maxLength={100} value={query} onChange={e=>search(e.target.value)}/>
      <button aria-label="Smaller book text" disabled={size<=14} onClick={()=>scale(size-2)}><Minus/></button>
      <button aria-label="Larger book text" disabled={size>=32} onClick={()=>scale(size+2)}><Plus/></button>
    </div>
    {term && <div className="bk-found" aria-live="polite">{found.length} pages
      {found.map(n=><button key={n} aria-current={page===n?"page":undefined} onClick={()=>go(n)}>{n}</button>)}
    </div>}
    <div className="bk-step">
      <button aria-label="Previous book page" disabled={page<=1} onClick={()=>go(page-1)}><ChevronLeft/></button>
      <label>Page <select aria-label="Book page" value={page} onChange={e=>go(+e.target.value)}>
        {Array.from({length:source.size},(_,i)=><option key={i}>{i+1}</option>)}
      </select> / {source.size}</label>
      <button aria-label="Next book page" disabled={page>=source.size} onClick={()=>go(page+1)}><ChevronRight/></button>
    </div>
    <p className="bk-credit">{source.author} · <a target="_blank" rel="noreferrer" href={"https://drive.google.com/file/d/"+source.id+"/view#page="+page}>Source edition ↗</a></p>
    <small className="bk-caution">Book text follows the supplied edition, including its printed references. Individual reports have not been separately graded. Use the study tab for Quran Foundation verses.</small>
    {error?<p role="alert">This edition could not be loaded. Reopen the book to try again.</p>:!pages?<p role="status">Opening the book…</p>:
    <article className="bk-body" aria-label={source.author+" page "+page} style={{fontSize:size}}>
      {pages[page-1].map((paragraph,i)=>{
        const Tag=paragraph.length<94 && (/^CHAPTER |^[A-Z ’:0-9-]{5,}$/.test(paragraph) || (i<4 && page===index[chapter][1] && !paragraph.startsWith("In the Name")) )?"h2":"p";
        return <Tag key={i}>{highlighted(paragraph,term)}</Tag>;
      })}
    </article>}
    <div className="bk-step">
      <button disabled={page===1} onClick={()=>go(page-1)}>Previous</button>
      <span>{page} / {source.size}</span>
      <button disabled={page===source.size} onClick={()=>go(page+1)}>Next</button>
    </div>
  </div>;
}
