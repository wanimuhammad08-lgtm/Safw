import {useEffect,useState} from "react";
import {ChevronLeft,ChevronRight,Minus,Plus} from "lucide-react";
import {stories} from "./guideIndex";

const pagesInBook=110;
const index=[
  ["Title and contents",1],["Translator’s note",3],["Publisher’s note",5],["Biography of Ibn Katheer",6],
  ...stories.map(([name,page],i)=>[(i+1)+". "+name,page])
];
function initial(){
  try{
    const n=Number(localStorage.getItem("safw:books:stories"));
    if(Number.isInteger(n)&&n>0&&n<=pagesInBook)return n;
  }catch{/* optional */}
  return 7;
}

export default function BookText(){
  const [pages,fill]=useState(null),[error,fail]=useState(false);
  const [page,pick]=useState(initial),[size,scale]=useState(18);
  const chapter=index.findLastIndex(([,n])=>n<=page);
  useEffect(()=>{
    let alive=true;
    import("./books/stories.json").then(({default:list})=>{
      if(list.length!==pagesInBook || !list.every(p=>p.length))throw Error();
      if(alive)fill(list);
    }).catch(()=>{if(alive)fail(true);});
    return ()=>{alive=false;};
  },[]);
  function go(n){
    if(!Number.isInteger(n)||n<1 || n>pagesInBook)return;
    pick(n);
    try{localStorage.setItem("safw:books:stories",String(n));}catch{/* optional */}
    window.scrollTo(0,0);
  }
  return <div className="bk">
    <div className="bk-chooser">
      <label>Story<select value={chapter} onChange={e=>go(index[+e.target.value][1])}>
        {index.map(([name],i)=><option key={name} value={i}>{name}</option>)}
      </select></label>
      <div className="bk-size" role="group" aria-label="Text size">
        <button aria-label="Smaller book text" disabled={size<=14} onClick={()=>scale(size-2)}><Minus/></button>
        <button aria-label="Larger book text" disabled={size>=32} onClick={()=>scale(size+2)}><Plus/></button>
      </div>
    </div>
    <div className="bk-step">
      <button aria-label="Previous book page" disabled={page<=1} onClick={()=>go(page-1)}><ChevronLeft/></button>
      <label>Page <select aria-label="Book page" value={page} onChange={e=>go(+e.target.value)}>
        {Array.from({length:pagesInBook},(_,i)=><option key={i}>{i+1}</option>)}
      </select> / {pagesInBook}</label>
      <button aria-label="Next book page" disabled={page>=pagesInBook} onClick={()=>go(page+1)}><ChevronRight/></button>
    </div>
    {error?<p role="alert">This edition could not be loaded. Reopen the book to try again.</p>:!pages?<p role="status">Opening the book…</p>:
    <article className="bk-body" aria-label={index[chapter][0]+", page "+page} style={{fontSize:size}}>
      {pages[page-1].map((paragraph,i)=>{
        const Tag=paragraph.length<94 && (/^CHAPTER |^[A-Z ’:0-9-]{5,}$/.test(paragraph) || (i<4 && page===index[chapter][1] && !paragraph.startsWith("In the Name")) )?"h2":"p";
        return <Tag key={i}>{paragraph}</Tag>;
      })}
    </article>}
    <div className="bk-step">
      <button disabled={page===1} onClick={()=>go(page-1)}>Previous</button>
      <span>{page} / {pagesInBook}</span>
      <button disabled={page===pagesInBook} onClick={()=>go(page+1)}>Next</button>
    </div>
  </div>;
}
