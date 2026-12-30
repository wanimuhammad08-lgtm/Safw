import {Link,useSearchParams} from "react-router-dom";
import {ArrowLeft,Brain,GraduationCap,Orbit,PanelsTopLeft,RefreshCw} from "lucide-react";
import {useAuth} from "../context/AuthContext";
import {useStudy} from "../components/quran/useStudy";
import {Desk,Universe} from "../components/quran/StudyDesk";
import {Arabic,Memory} from "../components/quran/StudyPractice";
import "../components/quran/practice.css";
import "../components/quran/learn.css";
import "../components/quran/study.css";

const tabs=[
  ["desk","Scholar Desk",PanelsTopLeft,Desk],["universe","Universe",Orbit,Universe],
  ["arabic","Arabic",GraduationCap,Arabic],["memory","Memory",Brain,Memory]
];

function Session({owner}){
  const [params,navigate]=useSearchParams();
  const [tab,,,View]=tabs.find(([key])=>params.get("tab")===key)||tabs[0];
  const study=useStudy(owner,tab);
  return <section className="qp ql qs">
    <header><Link to="/quran/learn"><ArrowLeft/> Study tools</Link>
      {tab!=="memory" && <div className="flex items-center gap-2">
        <small role="status">{study.status}</small>
        {study.syncNow && <button className="rounded-full bg-[#eaf4ef] p-3 text-[#074940]" title="Sync now"
          aria-label="Sync now" disabled={study.status==="Syncing…"} onClick={study.syncNow}><RefreshCw/></button>}
      </div>}</header>
    <h1>Connected study</h1>
    <nav className="ql-tabs" aria-label="Connected study">{tabs.map(([id,title,Icon])=>
      <Link key={id} to={"?tab="+id} aria-current={tab===id?"page":undefined}><Icon/>{title}</Link>)}</nav>
    <View key={params.toString()} {...{study,params,navigate,owner}}/>
  </section>;
}
export default function QuranStudy(){
  const owner=useAuth().user?.id;
  return <Session key={owner||"guest"} owner={owner}/>;
}
