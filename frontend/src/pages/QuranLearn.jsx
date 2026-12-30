import {lazy,Suspense,useState} from "react";
import {journeyKey,journeySteps,putStudy} from "../components/quran/studyData";
import {Link,useSearchParams} from "react-router-dom";
import {ArrowLeft, ChevronRight, Columns2, Download, Languages, Tags} from "lucide-react";
import {useStudy} from "../components/quran/useStudy";
import {SaveWord} from "../components/quran/StudyPractice";
import {useAuth} from "../context/AuthContext";
import Downloads from "../components/quran/Downloads";
import {useResource} from "../components/quran/library";
import "../components/quran/practice.css";
import "../components/quran/learn.css";

const TopicJourney=lazy(()=>import("../components/quran/TopicJourney"));

function Passage({start,end=start}){
  const [s,n]=start.split(":");
  return <Link className="ql-ref" to={"/quran/"+s+"#ayah="+n}>{start}{start!==end?" – "+end:""} <span aria-hidden="true">→</span></Link>;
}

function Resource({path,children}){
  const {data,error,retry}=useResource(path);
  if(error)return <div role="alert"><p>{[404,422].includes(error.status)?"No verified entry is available for this selection.":"Unable to load this resource. Check your connection."}</p>
    <button className="qp-primary" onClick={retry}>Try again</button></div>;
  if(!data)return <p role="status">Loading from Quran Foundation…</p>;
  return children(data);
}

function Pager({params,page,next}){
  const target=n=>{const p=new URLSearchParams(params);p.set("page",n);return "?"+p;};
  if(!next && page===1)return null;
  return <nav className="qp-actions" aria-label="Results">
    {page>1 && <Link to={target(page-1)}>← Previous</Link>}
    <p>Page {page}</p>
    {next && <Link to={target(next)}>Next →</Link>}
  </nav>;
}

function Topics({params,page}){
  const study=useStudy(useAuth().user?.id);
  const [query,set]=useState("");
  const id=Number(params.get("topic"));
  const list=<Link className="ql-ref" to="?tab=topics&list=1">My Quran journey · {journeySteps(study.data).length} →</Link>;
  if(params.has("list"))return <Suspense fallback={<p>Opening your reading list…</p>}><TopicJourney study={study}/></Suspense>;
  if(id>0 && Number.isInteger(id))return <>
    <div className="qp-row"><Link className="ql-ref" to="?tab=topics">← All topics</Link>{list}</div>
    <Resource path={"topics/"+id+"?page="+page}>{data=><>
      <h2>{data.title}</h2>
      <p>{data.authority} · Open any reference to read the passage in context.</p>
      {data.items.map(group=><section className="ql-group" key={group.id}>
        <h3>{group.title}</h3>
        {group.spans.map(([start,end],i)=>{
          const key=journeyKey(id,page,group.id,start,end);
          const prior=study.data.journey[key];
          return <div className="qp-row" key={i}>
            <Passage {...{start,end}}/>
            {prior && !prior.deleted?<Link to="?tab=topics&list=1">In reading list →</Link>:
              <button onClick={()=>study.update(d=>putStudy(d,"journey",key,prior,{state:"pending",added:Date.now()}))}>Save passage</button>}
          </div>;
        })}
      </section>)}
      {!data.items.length && <p>No passages listed.</p>}
      <Pager {...{params,page}} next={data.next}/>
    </>}</Resource>
  </>;
  return <><div className="qp-row"><h2>Explore by topic</h2>{list}</div>
    <label>Search the subject index<input type="search" placeholder="Find a topic" value={query} onChange={e=>set(e.target.value)}/></label>
    <Resource path="topics">{data=>{
      const rows=data.items.filter(x=>x.name.toLowerCase().includes(query.trim().toLowerCase()));
      return <><p role="status">{rows.length} {rows.length===1?"topic":"topics"} · Quran Foundation</p>
        <div className="ql-list">{rows.map(x=><Link key={x.id} to={"?tab=topics&topic="+x.id}>{x.name}<ChevronRight/></Link>)}</div></>;
    }}</Resource>
  </>;
}

function Dictionary({params,page}){
  const study=useStudy(useAuth().user?.id);
  const ref=params.get("location");
  const term=params.get("q") || "";
  const exact=params.has("exact")?params.get("exact")==="true":!!ref;
  const [input,set]=useState(term);
  const [,navigate]=useSearchParams();
  function search(q,location,strict){
    const selector=q?{q}:{location};
    navigate({tab:"dictionary",...selector,exact:String(strict)});
  }
  const request=new URLSearchParams({...(ref?{location:ref}:{q:term}),exact,page});
  return <>
    <h2>Word dictionary</h2>
    <p>Search one Arabic word in Imla’i spelling, or choose Dictionary in word study. Each result shows the English meaning at that position.</p>
    <form className="ql-query" onSubmit={e=>{e.preventDefault();if(input.trim())search(input.trim(),null,exact);}}>
      <input type="search" aria-label="Arabic word" required dir="rtl" lang="ar" maxLength={90} value={input} onChange={e=>set(e.target.value)}/>
      <button className="qp-primary" disabled={!input.trim()}>Search</button>
    </form>
    <label><input type="checkbox" checked={exact} onChange={e=>{
      if(input.trim() || ref)search(input.trim(),ref,e.target.checked);
      else navigate({tab:"dictionary",exact:String(e.target.checked)});
    }}/> Match diacritics exactly</label>
    {!ref && !term?<div className="qp-actions"><Link to="?tab=dictionary&location=1:1:1">Explore the first word of Al-Fatihah →</Link></div>:
    <Resource path={"dictionary?"+request}>{data=><>
      <div className="qp-row"><h3 className="ql-ar" lang="ar" dir="rtl">{data.form}</h3>
        <small>{data.total} occurrences · English word meanings, edition {data.edition}</small></div>
      {!data.total && <p>No matches. Check the spelling or search without diacritics.</p>}
      {data.items.map(x=><section className="ql-group" key={x.id}>
        <div className="qp-row"><div><Passage start={x.key}/> · Word {x.position}</div>
          <strong>{x.meaning || "Meaning unavailable"}</strong>
          <SaveWord study={study} row={x} exact={exact} page={page}/></div>
        <div className="ql-ar" lang="ar" dir="rtl">{x.verse}</div>
      </section>)}
      <Pager {...{params,page}} next={page*20<data.total?page+1:null}/>
    </>}</Resource>}
  </>;
}

function Compare({params}){
  const n=Math.max(1,Number(params.get("pair")) || 1);
  const [hidden,hide]=useState(1);
  return <><h2>Similar passages</h2>
    <p>Read one ayah and recall the other. Reveal it to check the wording against the complete verse.</p>
    <Resource path={"similar/"+n}>{data=><>
      <div className="qp-banner"><small>Pair {n} of {data.total}</small><h3>{data.title}</h3>
        <Link className="ql-ref" to={"?tab=topics&topic="+data.topic}>View topic →</Link></div>
      <div className="ql-pair">{data.items.map((item,i)=><section key={item.key}>
        <div className="qp-row"><Passage start={item.key}/>
          <button aria-expanded={hidden!==i} onClick={()=>hide(hidden===i?-1:i)}>{hidden===i?"Reveal":"Hide"} {item.key}</button></div>
        {hidden===i?<p>Recall this ayah before revealing it.</p>:<div className="ql-ar" lang="ar" dir="rtl">{item.verse}</div>}
      </section>)}</div>
      <nav className="qp-actions" aria-label="Practice pairs">
        {n>1 && <Link to={"?tab=similar&pair="+(n-1)}>← Previous pair</Link>}
        <Link className="qp-primary" to={"?tab=similar&pair="+(n===data.total?1:n+1)}>{n===data.total?"Start over":"Next pair →"}</Link>
      </nav>
      <p>Selected by Safw from the same subject heading in {data.authority}.</p>
    </>}</Resource>
  </>;
}

const tabs=[
  ["offline","Offline",Download,Downloads],["topics","Topics",Tags,Topics],
  ["dictionary","Dictionary",Languages,Dictionary],["similar","Similar",Columns2,Compare]
];
export default function QuranLearn(){
  const [params]=useSearchParams();
  const [tab,,,View]=tabs.find(([key])=>params.get("tab")===key) || tabs[0];
  const page=Math.max(1,parseInt(params.get("page"),10)||1);
  return <section className="qp ql">
    <header><Link to="/quran"><ArrowLeft/> Quran</Link><small>Quran Foundation</small></header>
    <h1>Study tools</h1>
    <nav className="ql-tabs" aria-label="Study tools">{tabs.map(([id,title,Icon])=>
      <Link key={id} to={"?tab="+id} aria-current={tab===id?"page":undefined}><Icon/>{title}</Link>)}</nav>
    {!(tab==="topics" && params.has("list")) && <><Link className="qp-row mb-4" to="/quran/study">
      <span><strong>Connected study</strong><small>Scholar Desk, Universe, Arabic and Memory</small></span><ChevronRight/>
    </Link>
    <Link className="qp-row mb-4" to="/quran/listen">
      <span><strong>Recitation tools</strong><small>Find a passage after Salah or follow your recitation</small></span><ChevronRight/>
    </Link></>}
    <View key={params.toString()} {...{params,page}}/>
  </section>;
}
