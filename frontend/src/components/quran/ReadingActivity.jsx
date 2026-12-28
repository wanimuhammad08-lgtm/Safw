import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { dayKey, readLog, streak } from "./readingLog";
import { activityEvent, importActivity, needsConsent, syncNow, syncState, updateActivity } from "./readingSync";

// A short foreground reading session counts only after an explicit opt-in.
// Flush on blur, route change or tab hide. Never tick the React tree.
export function useReadingActivity(owner, place, enabled) {
  const location = useRef(place);
  const [tracking,track]=useState(()=>!!readLog(owner).goal);
  useEffect(()=>{
    const refresh=()=>track(!!readLog(owner).goal);
    refresh();
    window.addEventListener(activityEvent,refresh);
    window.addEventListener("storage",refresh);
    return ()=>{
      window.removeEventListener(activityEvent,refresh);
      window.removeEventListener("storage",refresh);
    };
  },[owner]);
  useEffect(()=>{location.current=place;},[place]);
  useEffect(()=>{
    if(!enabled || !tracking) return;
    let last=performance.now(), active=last;
    let focused=document.hasFocus() && !document.hidden;
    function flush() {
      const now=performance.now();
      const seconds=Math.max(0,Math.min(now,active+90000)-last)/1000;
      last=now;
      if (!focused || !location.current || !seconds) return;
      try {updateActivity(owner,{seconds,place:location.current});}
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
  },[owner,enabled,tracking]);
}

export default function ReadingActivity({owner}) {
  const [log,set]=useState(()=>readLog(owner));
  const now=new Date();
  const today=log.days.find(day=>day.key===dayKey(now));
  const minutes=Math.floor((today?.seconds || 0)/60);
  const [open,expand]=useState(false);
  const [status,setStatus]=useState(()=>syncState(owner));
  const legacy=needsConsent(owner,log);
  const cloud=!!owner && !legacy;
  useEffect(()=>{
    function refresh(){
      set(readLog(owner));
      setStatus(syncState(owner));
    }
    refresh();
    window.addEventListener(activityEvent,refresh);
    return ()=>window.removeEventListener(activityEvent,refresh);
  },[owner]);
  function save(action) {
    try {
      if(action.import) importActivity(owner);
      else updateActivity(owner,action);
    } catch {toast.error("Could not save reading activity on this device.");}
  }
  return <div className="mb-4 text-sm">
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <button className="dg-textlink inline-flex items-center gap-2 py-2" aria-expanded={open} onClick={()=>{expand(!open);if(!open)syncNow(owner);}}>
        <CalendarDays size={17}/>{log.goal?minutes+" / "+log.goal+" min today":"Reading goal & history"}
      </button>
      <Link className="dg-textlink inline-flex items-center gap-2 py-2" to="/bookmarks"><Bookmark size={16}/>Collections</Link>
    </div>
    {open && <section aria-label="Reading activity" className="mt-2 rounded-xl bg-[#eaf4ef] p-4 text-[#104c44]">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label className="font-semibold">Daily reading goal
          <select value={log.goal} onChange={e=>{
            const goal=Number(e.target.value);
            save({goal});
          }} className="ml-3 rounded-lg bg-card p-2">
            {[0,1,5,10,15,20,30,45,60].map(n=><option key={n} value={n}>{n?n+" min":"Off"}</option>)}
          </select>
        </label>
        <strong>{streak(log.days,now)} day streak</strong>
      </div>
      <p className="mt-2 text-xs leading-relaxed">Choose a goal to track active reading time. Tracking pauses after 90 seconds of inactivity.</p>
      {cloud?<div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span role="status">{status==="saved"?"Synced with your Safw account":status==="syncing"?"Syncing with Safw…":
          status==="offline"?"Saved on this device. Sync will retry.":"Waiting to sync"}</span>
        <button type="button" className="underline py-2" disabled={status==="syncing"} onClick={()=>syncNow(owner)}>Sync now</button>
      </div>:legacy?<div className="mt-2 text-xs">
        Your earlier activity is still on this device. Merge it with your private Safw history to sync across devices.
        <button className="underline block py-2" onClick={()=>save({import:true})}>Merge and sync</button>
      </div>:<p className="mt-2 text-xs">Guest history stays here. <Link className="underline" to="/more/profile">Sign in</Link> to sync account activity.</p>}
      <div className="my-4 grid grid-cols-7 gap-1 text-center text-xs">
        {Array.from({length:7},(_,i)=>{
          const key=dayKey(now,i-6),day=log.days.find(d=>d.key===key);
          return <div key={key} className="space-y-1">
            <div>{new Date(key+"T12:00:00").toLocaleDateString("en",{weekday:"short"})}</div>
            <div className={"rounded-lg py-2 "+(day && day.seconds>=day.goal*60?"bg-primary text-primary-foreground":"bg-card")}>
              {day?(day.seconds<60?"<1":Math.floor(day.seconds/60))+"m":"–"}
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
        if (window.confirm(cloud?"Clear your Safw reading history and streak on all devices?":"Clear your reading history and streak on this device?")) save({clear:true});
      }}>Clear history</button>}
    </section>}
  </div>;
}
