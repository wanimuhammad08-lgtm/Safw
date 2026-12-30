import {useEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,Link2,Unlink2} from "lucide-react";
import {Link} from "react-router-dom";
import {toast} from "sonner";
import {quran} from "../../lib/api";
import {qurancom} from "../../lib/qurancom";
import {plain} from "./reader";
import {Translation} from "./Words";
import {useResource} from "./library";
import {adjacent,approvedEdges,counts,validKey,putStudy} from "./studyData";

// Never keep displaying an earlier edition or verse during a new request.
function useResult(id,load){
  const [value,set]=useState({});
  const [tries,repeat]=useState(0);
  useEffect(()=>{
    const ac=new AbortController();
    load(id,ac.signal).then(data=>{if(!ac.signal.aborted)set({id,data});})
      .catch(()=>{if(!ac.signal.aborted)set({id,error:true});});
    return ()=>ac.abort();
  },[id,load,tries]);
  return {...(value.id===id?value:{}),retry:()=>{set({});repeat(x=>x+1);}};
}

function Waiting({result,label="source"}){
  return result.error?<div role="alert"><p>This {label} is unavailable for the current selection.</p>
    <button className="qp-primary" onClick={result.retry}>Retry</button></div>:<p role="status">Loading {label}…</p>;
}

function Steps({value,move,label}){
  const previous=adjacent(value,-1),next=adjacent(value,1);
  return <div className="qs-steps">
    <button aria-label={"Previous ayah "+label} disabled={!previous} onClick={()=>move(previous)}><ChevronLeft/></button>
    <strong>{value}</strong>
    <button aria-label={"Next ayah "+label} disabled={!next} onClick={()=>move(next)}><ChevronRight/></button>
  </div>;
}

async function chapterNames(){
  const chapters=await qurancom.chapters();
  if(chapters.length!==114 || chapters.some((x,i)=>x.number!==i+1 || x.numberOfAyahs!==counts[i]))throw Error();
  return chapters;
}
function Picker({value,move}){
  const names=useResult("surahs",chapterNames).data;
  const [s,n]=value.split(":").map(Number);
  return <div className="qs-picker">
    <label>Surah<select value={s} onChange={e=>move(e.target.value+":1")}>
      {counts.map((_,i)=><option key={i} value={i+1}>{i+1}{names?" · "+names[i].englishName:""}</option>)}</select></label>
    <label>Ayah<select value={n} onChange={e=>move(s+":"+e.target.value)}>
      {Array.from({length:counts[s-1]},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
    <Steps value={value} move={move} label="in study"/>
  </div>;
}

export function Passage({value}){
  const [s,n]=value.split(":").map(Number);
  const result=useResource("packs/"+s);
  const row=result.data?.verses?.[n-1];
  if(!result.data)return <Waiting result={result} label="Arabic text"/>;
  if(result.data.surah!==s || row?.[0]!==value || !row[1])return <p role="alert">Arabic text unavailable.</p>;
  return <div className="qs-original">
    <Link className="ql-ref" to={"/quran/"+s+"#ayah="+n}>{result.data.title} · {value} →</Link>
    <div lang="ar" dir="rtl" className="ql-ar">{row[1]}</div>
  </div>;
}

async function catalogue(){
  const collections=await Promise.allSettled([quran.readerEditions(),quran.readerTafsirs()]);
  const result=collections.flatMap(({value},i)=>Array.isArray(value)?value.map(source=>({
    code:(i?"tf-":"tr-")+source.id,label:source.name,language:source.language_name,kind:i?"Tafsir":"Translation"
  })):[]);
  if(!result.length)throw Error();
  return result.sort((a,b)=>a.language.localeCompare(b.language)||a.label.localeCompare(b.label));
}

async function loadEdition(id,signal){
  const [code,key]=id.split("/");
  const edition=Number(code.split("-")[1]);
  if(code.startsWith("tf-")){
    const result=await qurancom.tafsir(edition,key);
    return {name:result.resource_name,text:plain(result.text),refs:result.verses};
  }
  const row=await qurancom.verse(key,[edition],signal);
  const item=row.translations.find(t=>t.resource_id===edition) || row.muyassar?.item;
  if(!item?.text?.trim() || item.resource_id!==edition)throw Error();
  return {item,group:row.muyassar};
}

async function footnote(id){
  const [source,number]=id.split("/");
  const note=await qurancom.footnote(number,source);
  if(!note)throw Error();
  return plain(note);
}

function Footnote({id,close}){
  const result=useResult(id,footnote);
  return <aside><button onClick={close}>Close footnote</button>
    {result.data?<p dir="auto">{result.data}</p>:<Waiting result={result} label="footnote"/>}</aside>;
}

function Note({id,study,title,drafts}){
  const saved=study.data.notes[id];
  const [draft,change]=useState(drafts.get(id)?.body??null);
  const [base,setBase]=useState(drafts.get(id)?.base);
  function edit(body,version=base){
    if(body===null)drafts.delete(id);
    else drafts.set(id,{body,base:version});
    change(body);
  }
  const open=draft!==null;
  function write(value){
    if(open && saved?.at!==base){toast.error("This note changed. Close and reopen it before editing.");return;}
    if(study.update(data=>putStudy(data,"notes",id,saved,value))){
      edit(null);toast.success(value.deleted?"Note removed":"Cited note saved");
    }
  }
  return <div className="qs-note">
    {open?<><label>{title}<textarea value={draft} maxLength={2000} onChange={e=>edit(e.target.value)}/></label>
      <div className="qp-actions">
        <button onClick={()=>edit(null)}>Cancel</button>
        <button className="qp-primary" disabled={!draft.trim()} onClick={()=>write({body:draft.trim()})}>Save note</button>
      </div></>:<>
      {saved?.body && <p dir="auto">{saved.body}</p>}
      <div className="qp-actions"><button onClick={()=>{setBase(saved?.at);edit(saved?.body||"",saved?.at);}}>{saved?.body?"Edit":"Add cited note"}</button>
      {saved?.body && <button onClick={()=>write({deleted:true})}>Remove note</button>}</div></>}
  </div>;
}

function Content({source,value,study,drafts}){
  const result=useResult(source.code+"/"+value,loadEdition);
  const [note,show]=useState("");
  if(!result.data)return <Waiting result={result} label={source.kind.toLowerCase()}/>;
  const {item,group,text,refs,name}=result.data;
  const author=name || source.label;
  return <>
    <div className="qs-reading" tabIndex={0} aria-label={author+" "+value}>
      <small>{author} · {value} · {item && item.source!=="quran-foundation"?"Quran.com public edition":"Quran Foundation"}</small>
      {refs?.length>1 && <p>This commentary covers {refs.join(", ")}.</p>}
      {group && <p>Grouped translation · Ayahs {group.first}–{group.last}</p>}
      <div className="qs-prose" dir="auto" onClick={event=>{
        const b=event.target.closest("button[data-id]");
        if(b)show((item.source||"public")+"/"+b.dataset.id);
      }}>
        {item?<Translation item={item} n={Number(value.split(":")[1])}/>:text}
      </div>
      {note && <Footnote id={note} close={()=>show("")}/>}
    </div>
    <Note drafts={drafts} id={value+":"+source.code} study={study} title={author+" · "+value}/>
  </>;
}

export function Desk({study,params}){
  const saved=study.data.desks.recent;
  const initial=validKey(params.get("ref"))?params.get("ref"):saved?.key || "1:1";
  const restore=!validKey(params.get("ref")) && saved?.linked===false;
  const [values,set]=useState(restore?[saved.a,saved.b]:[initial,initial]);
  const [linked,link]=useState(!restore);
  const [active,activate]=useState(restore?saved.focus:0);
  const [drafts]=useState(()=>new Map());
  const [sources,select]=useState([params.get("left")||saved?.left||"tr-20",saved?.right||"tf-169"]);
  const catalog=useResult("catalog",catalogue);
  // On a fresh device the first remote snapshot arrives after the desk mounts.
  // Respect explicit links and never move a reader who has started interacting.
  const untouched=useRef(!saved && !validKey(params.get("ref")) && !params.has("left"));
  function restoreDesk(row){
    untouched.current=false;
    set(row.linked===false?[row.a,row.b]:[row.key,row.key]);
    select([row.left,row.right]);link(row.linked!==false);activate(row.focus||0);
  }
  useEffect(()=>{
    if(saved && untouched.current)restoreDesk(saved);
  },[saved]);
  const touched=()=>{untouched.current=false;};
  const at=values[active];
  function move(key,i=active){
    if(validKey(key))set(prev=>prev.map((x,j)=>linked || i===j?key:x));
  }
  function save(){
    if(study.update(data=>putStudy(data,"desks","recent",saved,{key:at,left:sources[0],right:sources[1],linked,a:values[0],b:values[1],focus:active})))
      toast.success("Saved desk and reference");
  }
  const choices=catalog.data||[];
  return <div onFocusCapture={touched} onPointerDownCapture={touched} onKeyDownCapture={touched}>
    <div className="qp-row"><h2>Scholar Desk</h2>
      <button disabled={!sources.every(code=>choices.some(x=>x.code===code))} onClick={save}>Save desk</button></div>
    {saved && <button className="ql-ref" onClick={()=>restoreDesk(saved)}>Restore saved desk · {saved.key}</button>}
    <div className="qs-tools"><Picker value={at} move={move}/>
      <button aria-pressed={linked} className="qs-toggle" onClick={()=>{
        if(!linked)set([at,at]);link(!linked);
      }}>{linked?<Link2/>:<Unlink2/>}{linked?"Verses linked":"Link verses"}</button>
    </div>
    <Passage value={at}/>
    {!catalog.data?<Waiting result={catalog} label="edition list"/>:<>
      <div className="qs-switch">{sources.map((code,i)=><button key={i} aria-pressed={i===active} onClick={()=>activate(i)}>
        {choices.find(x=>x.code===code)?.label || "Choose edition"}</button>)}</div>
      <div className="qs-columns">{sources.map((code,i)=>{
        const source=choices.find(x=>x.code===code);
        return <section key={i} className={active===i?"qs-selected":""} onFocus={()=>activate(i)} onClick={()=>activate(i)}>
          <label>Source {i+1}<select value={source?code:""} onChange={e=>{
            const choice=e.target.value;select(old=>old.map((x,j)=>i===j?choice:x));
          }}>
            {!source && <option disabled value="">Choose edition</option>}
            {["Translation","Tafsir"].map(kind=><optgroup key={kind} label={kind}>
              {choices.filter(x=>x.kind===kind).map(x=><option key={x.code} value={x.code}>{x.language} · {x.label}</option>)}
            </optgroup>)}
          </select></label>
          {!linked && <Steps value={values[i]} label={"in source "+(i+1)} move={key=>move(key,i)}/>}
          {source && <Content drafts={drafts} key={code+"/"+values[i]} source={source} value={values[i]} study={study}/>}
        </section>;
      })}</div>
    </>}
    <details className="qs-notes"><summary>My cited notes</summary>
      {Object.entries(study.data.notes).filter(([,x])=>x.body).map(([id,x])=>{
        const [s,n,code]=id.split(":");
        return <div className="qp-row" key={id}>
          <Link to={"?tab=desk&ref="+s+":"+n+"&left="+code}>{s}:{n} · {choices.find(a=>a.code===code)?.label||code} →</Link>
          <p dir="auto">{x.body}</p>
        </div>;
      })}
      {!Object.values(study.data.notes).some(x=>x.body) && <p>No notes saved yet.</p>}
    </details>
  </div>;
}

async function related(id,signal){
  const [s,n,page]=id.split(":").map(Number);
  const key=s+":"+n;
  const result=await quran.study(s,n,"related",page,signal);
  return {rows:approvedEdges(result,key),next:result.next===page+1?result.next:null};
}
export function Universe({params,navigate}){
  const key=validKey(params.get("ref"))?params.get("ref"):"2:35";
  const page=Math.max(1,Math.min(1000,parseInt(params.get("p"),10)||1));
  const result=useResult(key+":"+page,related);
  function go(ref,p=1){navigate({tab:"universe",ref,p:String(p)});}
  return <>
    <h2>Quran Universe</h2>
    <div className="qs-tools"><Picker value={key} move={go}/><Link className="qs-toggle" to={"/quran/study?tab=desk&ref="+key}>Compare</Link></div>
    <div className="qs-map">
      {[-1,1].map(direction=>{
        const target=adjacent(key,direction);
        return target?<button className="qs-item" key={target} onClick={()=>go(target)}>
          <small>{direction===-1?"Previous":"Next"} ayah</small>{target}</button>:<span key={direction}/>;
      })}
      <div><Passage value={key}/></div>
    </div>
    <div className="qp-actions">
      <Link to={"/quran/"+key.replace(":","#ayah=")}>Read in context →</Link>
      <Link to="/quran/learn?tab=topics">Explore topics →</Link>
    </div>
    <h3>Related passages</h3>
    <p>Quran Foundation subject index · Open the first ayah of each passage. Use Back to retrace your steps.</p>
    {!result.data?<Waiting result={result} label="subject index"/>:<>
      {!result.data.rows.length && <p>No other references on this page.</p>}
      {result.data.rows.map(x=><details className="qs-notes" key={x.id}>
        <summary>{x.id}{x.end!==x.id?" – "+x.end:""} · {x.relation}</summary>
        <div className="ql-ar" dir="rtl" lang="ar">{x.arabic}</div>
        {x.body && <><div dir="auto" className="qs-prose">{x.body}</div><small>{x.translator}</small></>}
        <button className="ql-ref" onClick={()=>go(x.id)}>Explore {x.id} →</button>
      </details>)}
      <div className="qp-actions">
        {page>1 && <button onClick={()=>go(key,page-1)}>← Previous</button>}
        {result.data.next && <button onClick={()=>go(key,page+1)}>More connections →</button>}
      </div>
    </>}
  </>;
}
