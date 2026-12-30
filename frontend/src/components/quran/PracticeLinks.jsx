import {CalendarDays,Download,AudioLines,ScanSearch,ChevronDown,BookOpenText,Languages,PenTool,BookMarked,Sparkles,LibraryBig} from "lucide-react";
import {Link} from "react-router-dom";
import "./shelf.css";

const tools=[
  ["Planner","practice?tab=planner",CalendarDays],
  ["Offline Quran","learn?tab=offline",Download],
  ["Follow my recitation","listen?tab=follow",AudioLines],
  ["Find a verse","listen?tab=find",ScanSearch]
];
export const guides=[
  ["Top 600 words","words",BookOpenText],
  ["Roman Urdu","roman",Languages],
  ["Trace the Quran","trace",PenTool],
  ["Tajweed rules","tajweed",Sparkles],
  ["Sciences of the Quran","sciences",LibraryBig],
  ["Stories of the Quran","stories",BookMarked]
];
export default function PracticeLinks(){
  return <nav className="safw-shelf" aria-label="Quran tools">
    <div>{tools.map(([title,path,Icon])=><Link key={path} to={"/quran/"+path}>
      <Icon aria-hidden="true"/>{title}</Link>)}</div>
    <details>
      <summary><LibraryBig/>Learn the Quran <span>6 guides</span><ChevronDown/></summary>
      <div>{guides.map(([name,key,Icon])=><Link key={key} to={"/quran/learn?tab="+key}><Icon/>{name}</Link>)}</div>
    </details>
  </nav>;
}
