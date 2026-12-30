import {useState} from "react";
import {Link} from "react-router-dom";
import words from "./frequent.json";
import {useResource} from "./library";

function Example({row}){
  const [word,meaning,key,pos]=row;
  const [s,n]=key.split(":");
  const {data,error,retry}=useResource("packs/"+s);
  const verse=data?.verses?.[n-1];
  return <div className="sg-example">
    <strong>{meaning}</strong>
    <small>Meaning in {key} · word {pos}</small>
    {verse?.[0]===key?<div lang="ar" dir="rtl" className="ql-ar">{verse[1]}</div>:
      error?<button onClick={retry}>Retry verse</button>:<p role="status">Loading verse…</p>}
    <Link className="ql-ref" to={"/quran/"+s+"#ayah="+n}>Read {word} in context →</Link>
  </div>;
}
const fold=s=>s.toLowerCase().normalize("NFD").replace(/[\p{M}ـ]/gu,"").trim();
export default function WordBook(){
  const [query,search]=useState("");
  const [page,go]=useState(0);
  const [focus,open]=useState(null);
  const items=words.map((row,i)=>({row,i})).filter(({row,i})=>!query.trim() ||
    fold(row[0]+" "+row[1]).includes(fold(query)) || String(i+1)===query.trim());
  return <>
    <p>Ranked by written form across 77,429 Quran words. Vowel marks are grouped. Tap a word to reveal one meaning in its original ayah.</p>
    <input type="search" dir="auto" aria-label="Search words" placeholder="Arabic, meaning or rank" value={query}
      onChange={e=>{search(e.target.value);go(0);open(null);}}/>
    <small>{items.length} {items.length===1?"word":"words"} · Quran Foundation · English word meanings, edition 59</small>
    {items.slice(page*20,page*20+20).map(({row,i})=><article className="sg-row" key={i}>
      <button aria-expanded={focus===i} onClick={()=>open(focus===i?null:i)}>
        <span>{i+1}</span><span lang="ar" dir="rtl" className="ql-ar">{row[0]}</span>
        <small>{row[4].toLocaleString()} uses {focus===i?"−":"+"}</small>
      </button>
      {focus===i && <Example row={row}/>}
    </article>)}
    {!!items.length && <div className="qp-actions">
      <button disabled={!page} onClick={()=>{go(page-1);window.scrollTo(0,0);}}>Previous</button>
      <span>{page+1} / {Math.ceil(items.length/20)}</span>
      <button disabled={(page+1)*20>=items.length} onClick={()=>{go(page+1);window.scrollTo(0,0);}}>Next</button>
    </div>}
  </>;
}
