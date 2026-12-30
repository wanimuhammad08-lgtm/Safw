import {lazy,useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {ChevronLeft,ChevronRight} from "lucide-react";
import words from "./frequent.json";
import {plain} from "./reader";
import {qurancom} from "../../lib/qurancom";
import {speechTokens} from "./recite";
import {pageFor} from "./practicePages";
import {digital} from "./digital";

const tagNames={
 N:"Noun",V:"Verb",P:"Preposition",PN:"Proper noun",PRON:"Pronoun",ADJ:"Adjective",ACC:"Accusative particle",
 NEG:"Negative particle",LOC:"Location adverb",T:"Time adverb",DEM:"Demonstrative pronoun",REL:"Relative pronoun",
 COND:"Conditional particle",CERT:"Particle of certainty",INTG:"Interrogative particle",CONJ:"Conjunction",
 PREV:"Preventive particle",PRO:"Prohibition particle",SUB:"Subordinating conjunction",EXL:"Explanation particle",
 EXP:"Exceptive particle",RET:"Retraction particle",AVR:"Aversion particle",EXH:"Exhortation particle",
 FUT:"Future particle",ANS:"Answer particle"
};
const fold=s=>s.toLowerCase().normalize("NFD").replace(/[\p{M}ـ]/gu,"").replace(/ٱ/g,"ا").trim();
const coverage=words.reduce((list,row,i)=>[...list,(list[i-1]||0)+row[4]],[]);
function Example({row}){
  const [data,set]=useState(null);
  const [attempt,retry]=useState(0);
  const [word,,key,pos]=row;
  useEffect(()=>{
    const ac=new AbortController();
    const signal=ac.signal;
    Promise.all([qurancom.recitationPage(pageFor(key),signal),digital(831,signal),digital(20,signal)])
      .then(([page,roman,en])=>{
        const line=page.find(v=>v.verse_key===key)?.words.filter(w=>w.char_type_name==="word");
        if(!line || !line.every(w=>w.text_uthmani) || line[pos-1]?.position!==pos ||
          speechTokens(line[pos-1]?.text_imlaei||"").join("")!==speechTokens(word).join(""))throw Error();
        if(!signal.aborted)set({line,roman:plain(roman.get(key)),en:plain(en.get(key))});
      }).catch(()=>{if(!signal.aborted)set({error:true});});
    return ()=>ac.abort();
  },[key,pos,word,attempt]);
  if(!data)return <p role="status">Opening {key}…</p>;
  if(data.error)return <p role="alert">Example unavailable. <button onClick={()=>{set(null);retry(n=>n+1);}}>Retry</button></p>;
  return <>
    <div lang="ar" dir="rtl" className="ql-ar">{data.line.map(w=><span key={w.id}>{w.position===pos?<mark>{w.text_uthmani}</mark>:w.text_uthmani}{" "}</span>)}</div>
    <Link className="ql-ref" to={"/quran/"+key.replace(":","#ayah=")}>Quran {key} · Word {pos} →</Link>
    <div className="wb-language"><small>English · Saheeh International</small><p lang="en">{data.en}</p></div>
    <div className="wb-language"><small>Roman Urdu · Abul Ala Maududi</small><p lang="ur-Latn">{data.roman}</p></div>
  </>;
}
function WordIndex(){
  const [query,search]=useState("");
  const [index,go]=useState(0);
  const filtered=words.map((row,i)=>({row,i})).filter(({row,i})=>!query.trim() ||
    fold([row[0],row[1],row[5]].join(" ")).includes(fold(query)) || String(i+1)===query.trim());
  const entry=filtered[index];
  const move=n=>{go(n);window.scrollTo(0,0);};
  return <>
    <input type="search" dir="auto" aria-label="Search words" placeholder="Arabic, pronunciation, meaning or rank" value={query}
      onChange={e=>{search(e.target.value);go(0);}}/>
    {!entry?<p>No matching word.</p>:<>
      <div className="wb-turn">
        <button aria-label="Previous word" disabled={!index} onClick={()=>move(index-1)}><ChevronLeft/></button>
        <label>Word <select aria-label="Choose word" value={index} onChange={e=>go(+e.target.value)}>
          {filtered.map(({row,i},n)=><option value={n} key={i}>#{i+1} · {row[5]}</option>)}</select></label>
        <button aria-label="Next word" disabled={index+1>=filtered.length} onClick={()=>move(index+1)}><ChevronRight/></button>
      </div>
      <article className="wb-page" key={entry.i}>
        <div className="wb-head">
          <small>WORD {entry.i+1} OF 600</small>
          <h2><span lang="ar" dir="rtl" className="ql-ar">{entry.row[0]}</span> {entry.row[5]}</h2>
          <strong>{entry.row[1]}</strong>
          <div>{entry.row[6].map(tag=>tagNames[tag]||tag).join(" + ")} · {entry.row[4].toLocaleString()} occurrences</div>
        </div>
        <Example row={entry.row}/>
        <footer><progress value={coverage[entry.i]} max={77429}/>
          First {entry.i+1} {entry.i?"forms cover":"form covers"} {(100*coverage[entry.i]/77429).toFixed(2)}% of Quran word occurrences.
        </footer>
      </article>
    </>}
    <details className="wb-source"><summary>How these words are counted</summary>
      Written forms are ranked across 77,429 words, grouping vowel marks. One example shows the meaning and stem grammar in context.
      Meanings and pronunciation come from Quran Foundation. Grammar from the <a href="https://corpus.quran.com/" target="_blank" rel="noreferrer">Quranic Arabic Corpus</a> v0.4, © 2011 Kais Dukes. <a href="/quran-grammar-notice.txt">Source notices</a>.
    </details>
  </>;
}

const Original=lazy(()=>import("./SourceReader"));
export default function WordBook(){
  const [original,choose]=useState(true);
  return <>
    <div className="bk-tabs"><button aria-pressed={original} onClick={()=>choose(true)}>Original workbook</button>
      <button aria-pressed={!original} onClick={()=>choose(false)}>Safw word index</button></div>
    {original?<Original kind="words"/>:<WordIndex/>}
  </>;
}
