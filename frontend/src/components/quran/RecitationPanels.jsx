import {useEffect,useRef,useState} from "react";
import {Bookmark,BookmarkCheck,Flag,RotateCcw,X,ChevronRight} from "lucide-react";
import {Link} from "react-router-dom";
import {API} from "../../lib/api";
import PlayAyah from "./PlayAyah";
import {counts,validKey} from "./studyData";
import {firstKey,pageFor,parts} from "./practicePages";
import {phraseStart} from "./RecitationPage";

export function Sheet({title,close,children}){
  const ref=useRef(null);
  useEffect(()=>{
    const el=ref.current;
    const overflow=document.body.style.overflow;
    el.showModal();document.body.style.overflow="hidden";
    return ()=>{el.close();document.body.style.overflow=overflow;};
  },[]);
  return <dialog className="rc-sheet" ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===ref.current)close();}}>
    <div><header><h2>{title}</h2><button aria-label="Close" onClick={close}><X/></button></header>{children}</div>
  </dialog>;
}

export function Chapters({list,go,bookmarks,recent,active}){
  const [tab,set]=useState("Surah"),[search,type]=useState("");
  const [chapter,choose]=useState(+active.split(":")[0]),[ayah,pick]=useState(+active.split(":")[1]);
  const rows=tab==="Surah"?counts.map((_,i)=>(i+1)+":1"):tab==="Juz"?parts:tab==="Bookmarks"?bookmarks:
    Array.from({length:604},(_,i)=>firstKey(i+1));
  const name=key=>list[+key.split(":")[0]-1]?.englishName || "Surah "+key.split(":")[0];
  return <>
    {recent.length>0 && <><h3>Recently practiced</h3>
      <div className="rc-options">{recent.map(k=><button key={k} onClick={()=>go(k)}>{name(k)} · {k}</button>)}</div></>}
    <form className="rc-go" onSubmit={e=>{e.preventDefault();go(chapter+":"+ayah);}}>
      <select aria-label="Surah" value={chapter} onChange={e=>{choose(+e.target.value);pick(1);}}>
        {counts.map((_,i)=><option key={i} value={i+1}>{i+1}. {name(i+1+":1")}</option>)}
      </select>
      <select aria-label="Ayah" value={ayah} onChange={e=>pick(+e.target.value)}>
        {Array.from({length:counts[chapter-1]},(_,i)=><option key={i}>{i+1}</option>)}
      </select>
      <button type="submit">Go</button>
    </form>
    <div className="rc-options">{["Surah","Juz","Page","Bookmarks"].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{set(t);type("");}}>{t}</button>)}</div>
    <input type="search" placeholder={"Search "+tab.toLowerCase()} aria-label="Filter destinations" value={search} onChange={e=>type(e.target.value)}/>
    {!rows.length && <p>Bookmark a verse to return to it here.</p>}
    {rows.map((k,i)=>{
      const text=(tab==="Bookmarks"?k:i+1)+". "+name(k);
      if(!text.toLowerCase().includes(search.trim().toLowerCase()) && !k.includes(search.trim()))return null;
      return <button key={k} className="rc-row" onClick={()=>go(k)}>
        <span>{text}</span><small>{tab==="Page"?k:"Page "+pageFor(k)}</small><ChevronRight/>
      </button>;
    })}
  </>;
}

export function Similar({word,words,go}){
  const [result,display]=useState({});
  const at=phraseStart(word);
  const text=words.filter(w=>w.key===word.key && w.pos>=at && w.pos<at+3).map(w=>w.form).join(" ");
  useEffect(()=>{
    if(!text)return;
    const ac=new AbortController();
    fetch(API+"/quran/library/passages",{method:"POST",headers:{"Content-Type":"application/json"},
      signal:ac.signal,credentials:"omit",cache:"no-store",body:JSON.stringify({phrase:text,page:1})})
      .then(async res=>{
        if(!res.ok)throw Error();
        const data=await res.json();
        if(data.source!=="quran-foundation" || data.edition!==null || !data.items.every(x=>validKey(x.key)&&x.verse))throw Error();
        if(!ac.signal.aborted)display(data);
      }).catch(()=>{if(!ac.signal.aborted)display({error:true});});
    return ()=>ac.abort();
  },[text]);
  if(!text)return <p>No repeated three-word phrase at this word.</p>;
  return <>
    <p className="rc-ar" dir="rtl" lang="ar">{text}</p>
    {!result.items?<p>{result.error?"Couldn’t check the verse index.":"Checking the verse index…"}</p>:
    <><p>{result.total} matching ayahs · showing up to 12</p>
      {result.items.map(x=><button className="rc-match" key={x.key} onClick={()=>go(x.key)}>
        <strong>{x.key}</strong><span className="rc-ar" dir="rtl" lang="ar">{x.verse}</span>
      </button>)}</>}
  </>;
}

export function WordActions({word,go,reciter,bookmarks,bookmark,compare}){
  return <>
    <p className="rc-ar" dir="rtl" lang="ar">{word.arabic}</p>
    <div className="rc-options"><button onClick={()=>go(word.key,word.pos)}>Start here</button>
      <PlayAyah verse={word.key} reciter={reciter}/>
      <button onClick={()=>bookmark(word.key)}>{bookmarks.includes(word.key)?<BookmarkCheck/>:<Bookmark/>}Bookmark</button>
      <button onClick={compare}>Similar phrases</button>
      <Link to={"/quran/"+word.key.replace(":","#ayah=")}>Open in reader →</Link></div>
  </>;
}

export function Review({items,latest,uncertain,dismiss,change,go,reciter,history,erase}){
  const [past,show]=useState(false);
  const selected=past?history:uncertain?[...items,uncertain]:items;
  return <>
    <p>Speech recognition can be wrong. Compare each suggestion with the ayah. This checks word order only.</p>
    <div className="rc-options"><button aria-pressed={!past} onClick={()=>show(false)}>This session</button>
      <button aria-pressed={past} onClick={()=>show(true)}>Past sessions</button></div>
    {!past && latest && !selected.some(row=>row.recording===latest) &&
      <label>Latest replay<audio controls style={{width:"100%"}} preload="none" src={latest}/></label>}
    {!selected.length && <p>{past?"No saved practice references.":"No differences to review yet."}</p>}
    {past && <p>Only verse references, positions and issue types are saved on this device when history is on.</p>}
    {[false,true].map(removed=><div key={String(removed)}>
      {removed && selected.some(x=>x.removed) && <h3>Dismissed</h3>}
      {selected.map((x,i)=>!!x.removed===removed && <article key={i} className="rc-review">
        <strong>{x.key} · Word {x.pos} · {x.kind}</strong>
        {x.date && <small>{new Date(x.date).toLocaleDateString()}</small>}
        {x.expected && <div>Expected <b lang="ar" dir="rtl" className="rc-ar">{x.expected}</b></div>}
        {x.heard && <div className="rc-recognized">Recognized <b lang="ar" dir="rtl" className="rc-ar">{x.heard}</b></div>}
        {x.pending && <p>This part is uncertain and hasn’t been scored. Your position hasn’t advanced.</p>}
        {x.recording && <label>{x.full?"Your full listening session":"Your recorded phrase"}<audio controls preload="none" src={x.recording}/></label>}
        <div className="rc-options"><PlayAyah verse={x.key} reciter={reciter}/>
          <button onClick={()=>go(x.key,x.pos)}><RotateCcw/>Retry</button>
          {x.pending && <button onClick={dismiss}>Dismiss</button>}
          {!past && !x.pending && <><button aria-label="Flag for review" aria-pressed={!!x.flag} onClick={()=>change(i,{flag:!x.flag})}><Flag/></button>
            <button onClick={()=>change(i,{removed:!removed})}>{removed?"Restore":"Dismiss"}</button></>}
        </div>
      </article>)}
    </div>)}
    {past && !!history.length && <button className="rc-clear" onClick={erase}>Clear local practice history</button>}
  </>;
}
