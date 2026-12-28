import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { addTime, dayKey, readLog, readerKey, streak } from "./readingLog";

// A short foreground reading session counts only after an explicit opt-in.
// Flush on blur, route change or tab hide. Never tick the React tree.
export function useReadingActivity(owner, place, enabled) {
  const location = useRef(place);
  useEffect(()=>{location.current=place;},[place]);
  useEffect(()=>{
    if(!enabled || !readLog(owner).goal) return;
    let last=performance.now(), active=last;
    let focused=document.hasFocus() && !document.hidden;
    function flush() {
      const now=performance.now();
      const seconds=Math.max(0,Math.min(now,active+90000)-last)/1000;
      last=now;
      if (!focused || !location.current || !seconds) return;
      const log=readLog(owner);
      if (!log.goal) return;
      const updated=addTime(log,new Date(),seconds,location.current);
      try {localStorage.setItem(readerKey("activity",owner),JSON.stringify(updated));}
      catch {toast.error("Could not save reading time.",{id:"reading-time"});}
    }
    function visibility() {
      flush();
      focused=document.hasFocus() && !document.hidden;
      active=last;
    }
    function resume() {
      const now=performance.now();
      if(now-active>90000) flush();
      active=now;
    }
    const events=["scroll","keydown","pointerdown"];
    for (const event of events) window.addEventListener(event,resume,{passive:true});
    window.addEventListener("blur",visibility);
    window.addEventListener("focus",visibility);
    window.addEventListener("pagehide",flush);
    document.addEventListener("visibilitychange",visibility);
    const timer=setInterval(flush,15000);
    return ()=>{
      clearInterval(timer);
      for (const event of events) window.removeEventListener(event,resume);
      window.removeEventListener("blur",visibility);
      window.removeEventListener("focus",visibility);
      window.removeEventListener("pagehide",flush);
      document.removeEventListener("visibilitychange",visibility);
      flush();
    };
  },[owner,enabled]);
}

export default function ReadingActivity({owner}) {
  const [log,set]=useState(()=>readLog(owner));
  const now=new Date();
  const today=log.days.find(day=>day.key===dayKey(now));
  const minutes=Math.floor((today?.seconds || 0)/60);
  const [open,expand]=useState(false);
  function save(next) {
    try {
      localStorage.setItem(readerKey("activity",owner),JSON.stringify(next));
      set(next);
    } catch {toast.error("Could not save reading activity on this device.");}
  }
  return <div className="mb-4 text-sm">
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <button className="dg-textlink inline-flex items-center gap-2 py-2" aria-expanded={open} onClick={()=>expand(!open)}>
        <CalendarDays size={17}/>{log.goal?minutes+" / "+log.goal+" min today":"Reading goal & history"}
      </button>
      <Link className="dg-textlink inline-flex items-center gap-2 py-2" to="/bookmarks"><Bookmark size={16}/>Collections</Link>
    </div>
    {open && <section aria-label="Reading activity" className="mt-2 rounded-xl bg-[#eaf4ef] p-4 text-[#104c44]">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label className="font-semibold">Daily reading goal
          <select value={log.goal} onChange={e=>{
            const goal=Number(e.target.value);
            save({goal,days:log.days.map(d=>goal && d===today?{...d,goal}:d)});
          }} className="ml-3 rounded-lg bg-card p-2">
            {[0,1,5,10,15,20,30,45,60].map(n=><option key={n} value={n}>{n?n+" min":"Off"}</option>)}
          </select>
        </label>
        <strong>{streak(log.days,now)} day streak</strong>
      </div>
      <p className="mt-2 text-xs leading-relaxed">Choose a goal to track active reading time. Tracking pauses after 90 seconds of inactivity. History stays on this device for {owner?"this account":"guests"}.</p>
      <div className="my-4 grid grid-cols-7 gap-1 text-center text-xs">
        {Array.from({length:7},(_,i)=>{
          const key=dayKey(now,i-6),day=log.days.find(d=>d.key===key);
          return <div key={key} className="space-y-1">
            <div>{new Date(key+"T12:00:00").toLocaleDateString("en",{weekday:"short"})}</div>
            <div className={"rounded-lg py-2 "+(day && day.seconds>=day.goal*60?"bg-primary text-primary-foreground":"bg-card")}>
              {day?Math.floor(day.seconds/60)+"m":"–"}
            </div>
          </div>;
        })}
      </div>
      <h3 className="font-semibold">Reading history</h3>
      {!log.days.length && <p className="mt-1 text-xs">Your last verse each day will appear here.</p>}
      <div className="max-h-56 overflow-auto">
        {log.days.map(({key,place,seconds})=><Link className="flex justify-between items-center gap-2 border-b border-primary/10 py-3" key={key}
          to={"/quran/"+place.surah+"#ayah="+place.n}>
          <span>{key} · {place.surah}:{place.n}</span><span>{seconds<60?"<1":Math.floor(seconds/60)} min</span>
        </Link>)}
      </div>
      {!!log.days.length && <button className="mt-3 underline" onClick={()=>{
        if (window.confirm("Clear your reading history and streak on this device?")) save({...log,days:[]});
      }}>Clear history</button>}
    </section>}
  </div>;
}
