import {ToolArt} from "../components/quran/PracticeLinks";
import {Link} from "react-router-dom";
import {ArrowLeft} from "lucide-react";
import {useAuth} from "../context/AuthContext";
import {usePractice} from "../components/quran/usePractice";
import Planner from "../components/quran/Planner";
import "../components/quran/practice.css";

function Plan({owner}){
  const practice=usePractice(owner);
  return <section className="qp sf-planner">
    <header><Link to="/quran"><ArrowLeft/>Quran</Link><small role="status">{practice.status}</small></header>
    <h1 className="guide-heading"><ToolArt name="planner"/>Quran planner</h1>
    <Planner practice={practice}/>
    {practice.syncNow && <button className="qp-primary" disabled={practice.status==="Syncing…"} onClick={practice.syncNow}>Sync now</button>}
  </section>;
}
export default function QuranPractice(){
  const owner=useAuth().user?.id;
  return <Plan key={owner || "guest"} owner={owner}/>;
}
