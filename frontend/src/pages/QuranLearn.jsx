import {lazy,Suspense} from "react";
import {Link,Navigate,useSearchParams} from "react-router-dom";
import {ArrowLeft,ChevronRight} from "lucide-react";
import {guides,ToolArt} from "../components/quran/PracticeLinks";
import "../components/quran/practice.css";
import "../components/quran/learn.css";
import "../components/quran/guides.css";
const Downloads=lazy(()=>import("../components/quran/Downloads"));
const WordBook=lazy(()=>import("../components/quran/WordBook"));
const BookText=lazy(()=>import("../components/quran/BookText"));

export default function QuranLearn(){
  const [params]=useSearchParams();
  const tab=params.get("tab");
  if(tab==="trace" || tab==="roman" || tab==="tajweed" || tab==="sciences")return <Navigate replace to="/quran"/>;
  const guide=guides.find(([,key])=>key===tab);
  return <section className="qp ql sg">
    <header><Link to="/quran"><ArrowLeft/>Quran</Link>
      <Link to={guide || tab==="offline"?"/quran/learn":"/quran/learn?tab=offline"}>{guide || tab==="offline"?"All guides":"Offline Quran"}</Link>
    </header>
    <h1 className="guide-heading">{(guide || tab==="offline") && <ToolArt name={tab}/>}{guide?.[0] || (tab==="offline"?"Offline Quran":"Learn the Quran")}</h1>
    <Suspense fallback={<p role="status">Opening…</p>}>
      {tab==="offline"?<Downloads/>:tab==="words"?<WordBook/>:guide?<BookText/>:
      guides.map(([name,key,,details])=><Link className="guide-link" key={key} to={"?tab="+key}><ToolArt name={key}/><div><strong>{name}</strong><small>{details}</small></div><ChevronRight/></Link>)}
    </Suspense>
  </section>;
}
