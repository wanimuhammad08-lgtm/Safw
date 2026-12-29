import { BookOpenCheck, CalendarDays, Highlighter, Repeat2 } from "lucide-react";
import { Link } from "react-router-dom";

export const practiceTabs=[
  ["hifz","Hifz",BookOpenCheck],["revision","Revision",Repeat2],
  ["planner","Planner",CalendarDays],["highlights","Highlights",Highlighter]
];
export default function PracticeLinks({active}){
  return <nav aria-label="Quran practice" className="grid grid-cols-4 gap-1 rounded-2xl bg-[#eaf4ef] p-1 mb-5">
    {practiceTabs.map(([id,name,Icon])=><Link to={"/quran/practice?tab="+id} key={id} aria-current={id===active?"page":undefined}
      className={"flex flex-col md:flex-row items-center justify-center gap-1.5 rounded-xl py-3 text-xs sm:text-sm font-semibold "+(active===id?"bg-[#08463e] text-white":"text-[#114940] hover:bg-white/70")}>
      <Icon size={18}/>{name}</Link>)}
  </nav>;
}
