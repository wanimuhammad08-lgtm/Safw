import {useEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,BookOpen,ZoomIn,ZoomOut} from "lucide-react";
import {qurancom} from "../../lib/qurancom";
import {digital} from "./digital";
import {plain} from "./reader";
import {useAuth} from "../../context/AuthContext";
import {editions,topics,wordPage,library,verifyBook} from "./sourceBook";

// Only parse a local copy of the exact edition whose pagination was reviewed.
function OriginalPage({file,page,half,total}){
  const host=useRef(null);
  const [doc,set]=useState(null),[error,fail]=useState(false),[ready,rendered]=useState("");
  const id=page+"-"+half;
  useEffect(()=>{
    let closed=false,task;
    const url=URL.createObjectURL(file);
    async function open(){
      const [{getDocument,GlobalWorkerOptions},worker]=await Promise.all([
        import("pdfjs-dist/build/pdf.mjs"),import("pdfjs-dist/build/pdf.worker.min.mjs?url")
      ]);
      if(closed)return;
      GlobalWorkerOptions.workerSrc=worker.default;
      task=getDocument({url,disableAutoFetch:true,disableStream:true,isEvalSupported:false,disableFontFace:true,useWasm:false});
      const handle=await task.promise;
      if(handle.numPages!==total)throw Error();
      if(!closed)set(handle);
    }
    open().catch(()=>{if(!closed)fail(true);});
    return ()=>{closed=true;task?.destroy().catch(()=>{});URL.revokeObjectURL(url);};
  },[file,total]);
  useEffect(()=>{
    if(!doc)return;
    let stale=false,task;
    const container=host.current;
    async function show(){
      const pdfPage=await doc.getPage(page);
      if(stale)return;
      const width=pdfPage.getViewport({scale:1}).width;
      const viewport=pdfPage.getViewport({scale:1350/width});
      const canvas=document.createElement("canvas");
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      task=pdfPage.render({canvas,viewport,annotationMode:0});
      await task.promise;
      if(stale)return;
      canvas.setAttribute("role","img");
      canvas.setAttribute("aria-label","Printed page "+page);
      container.replaceChildren(canvas);rendered(id);
      pdfPage.cleanup();
    }
    show().catch(()=>{if(!stale)fail(true);});
    return ()=>{stale=true;task?.cancel();container.replaceChildren();};
  },[doc,id,page]);
  return <>
    {error?<p role="alert">Couldn’t render this page. Reopen your edition in an updated browser.</p>:ready!==id?<p role="status">Opening page {page}…</p>:null}
    <div ref={host} className={half===null?"bk-page":"bk-page half part"+half}/>
  </>;
}

function FirstEntry(){
  const [example,set]=useState(null);
  useEffect(()=>{
    const ac=new AbortController(),key="59:21";
    Promise.all([qurancom.teacherVerse(key,ac.signal),digital(20,ac.signal),digital(831,ac.signal)])
      .then(([rows,en,ur])=>{
        const words=rows.filter(w=>w.char_type_name==="word");
        if(!ac.signal.aborted && words.length===18 && words[9].position===10)set({words,en:plain(en.get(key)),ur:plain(ur.get(key))});
      }).catch(()=>{});
    return ()=>ac.abort();
  },[]);
  return <article className="bk-sample" aria-label="Workbook example">
    <strong>#1</strong><h2><span lang="ar" dir="rtl">مِنْ</span> (Min)</h2><h2>From (Se)</h2>
    <div>Preposition · Repeats 3,226 times</div>
    {example && <p dir="rtl" lang="ar">{example.words.map(w=><span key={w.id}>{w.position===10?<mark>{w.text_uthmani}</mark>:w.text_uthmani}{" "}</span>)}</p>}
    <a href="/quran/59#ayah=21">Quran 59:21 →</a>
    {example && <><p lang="en">{example.en}</p><p lang="ur-Latn">{example.ur}</p>
      <small>Full ayah · Saheeh International and Maududi</small></>}
    <strong>Workbook coverage · 4.35%</strong>
  </article>;
}

function LibraryReader({kind,owner}){
  const book=editions[kind],key=owner+":"+book.digest;
  const words=kind==="words";
  const max=words?600:book.pages;
  const [file,assign]=useState(undefined),[notice,tell]=useState(""),[busy,wait]=useState(false);
  const [n,change]=useState(()=>{
    try{const last=Number(localStorage.getItem(key));if(Number.isInteger(last)&&last>=1&&last<=max)return last;}catch{/* optional */}
    return 1;
  });
  const [full,toggle]=useState(false),[zoom,magnify]=useState(1);
  const {page,half}=words?wordPage(n):{page:n,half:null};
  useEffect(()=>{
    let live=true;
    library("get",key).then(f=>{if(live)assign(f||null);}).catch(()=>{if(live)assign(null);});
    return ()=>{live=false;};
  },[key]);
  async function connect(f){
    if(!f)return;
    tell("Checking your edition…");wait(true);
    try{
      if(!await verifyBook(book,f)){tell("This file doesn’t match the edition shown. Choose the original PDF.");return;}
      const data=f.slice(0,f.size,"application/pdf");
      try{await library("put",key,data);tell("");}catch{tell("Only open for this visit. There isn’t enough local storage to keep the book.");}
      assign(data);
    }catch{tell("Couldn’t open the file. Try again from your device.");}
    finally{wait(false);}
  }
  function select(number){
    if(number<1||number>max)return;
    change(number);magnify(1);
    try{localStorage.setItem(key,String(number));}catch{/* optional */}
    window.scrollTo(0,0);
  }
  const choose=<label className="bk-import"><BookOpen/> Open my copy<input aria-label="Open my copy" disabled={busy} type="file" accept="application/pdf,.pdf" onChange={e=>{connect(e.target.files[0]);e.target.value="";}}/></label>;
  if(file===undefined)return <p role="status">Checking your library…</p>;
  return <div className="bk">
    {!words && <label>Contents<select aria-label="Select topic" value={topics.findLast(([p])=>p<=n)[0]} onChange={e=>select(+e.target.value)}>
      {topics.map(([p,name])=><option key={p} value={p}>{p}. {name}</option>)}
    </select></label>}
    <div className="bk-step">
      <button aria-label="Previous entry" disabled={n===1} onClick={()=>select(n-1)}><ChevronLeft/></button>
      <label>{words?"Word":"Page"} <select aria-label={words?"Choose word":"Book page"} value={n} onChange={e=>select(+e.target.value)}>
        {Array.from({length:max},(_,i)=><option key={i} value={i+1}>{words?"#":""}{i+1}</option>)}
      </select> / {max}</label>
      <button aria-label="Next entry" disabled={n===max} onClick={()=>select(n+1)}><ChevronRight/></button>
    </div>
    {notice && <p role="status">{notice}</p>}
    {file?<><div className="bk-pan" key={n}><div style={{width:(100*zoom)+"%"}}>
      <OriginalPage file={file} page={page} half={full?null:half} total={book.pages}/>
    </div></div>
    <div className="bk-step">
      <button aria-label="Zoom out" disabled={zoom<=1} onClick={()=>magnify(zoom-.5)}><ZoomOut/></button>
      <span>Page {page}</span>
      {half!==null && <button onClick={()=>toggle(!full)}>{full?"One word":"Full page"}</button>}
      <button aria-label="Zoom in" disabled={zoom>=3} onClick={()=>magnify(zoom+.5)}><ZoomIn/></button>
    </div></>:<>
      {words && n===1 && <FirstEntry/>}
      <div className="qp-banner"><h2>{book.name}</h2>
        <p>{words?"Open the original edition to see all 600 entries, their examples and the publisher’s coverage figures (4.35% to 81.64%).":"Open the original 126 pages, including the diagrams, exercises and answers."}</p>
        {choose}
        <p>This copy stays in this browser. No upload. Use your own copy on each device.</p>
      </div>
    </>}
    <p className="bk-credit">{book.name} · <a target="_blank" rel="noreferrer" href={"https://drive.google.com/file/d/"+book.id+"/view#page="+page}>Source ↗</a></p>
    {file && <details><summary>Manage this copy</summary>
      <button className="qp-link" onClick={async()=>{try{await library("remove",key);assign(null);tell("Local copy removed. Your original file is unchanged.");}catch{tell("Couldn’t remove the local copy.");}}}>Remove local copy</button>
    </details>}
  </div>;
}
export default function SourceReader({kind}){
  const owner=useAuth()?.user?.id||"guest";
  return <LibraryReader key={owner+kind} kind={kind} owner={owner}/>;
}
