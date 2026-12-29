import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {datesAfter,intervals,schedule} from "./practice";
import {dayKey} from "./readingLog";

const weekday=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const pretty=date=>new Date(date+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
export default function Planner({practice}){
  const {plan,checks}=practice.data;
  const [today,refresh]=useState(()=>dayKey(new Date()));
  useEffect(()=>{
    const update=()=>refresh(dayKey(new Date()));
    const timer=setTimeout(update,Math.max(10,+new Date(datesAfter(today,1)+"T00:00:00")-Date.now()+100));
    window.addEventListener("focus",update);
    return ()=>{clearTimeout(timer);window.removeEventListener("focus",update);};
  },[today]);
  const [edit,set]=useState(null);
  const editing=edit || !plan;
  const draft=edit || {first:1,end:datesAfter(today,29),rest:[]};
  const skipped=Object.keys(checks).filter(key=>checks[key].done).map(Number);
  const preview={...draft,skipped,start:today,zone:Intl.DateTimeFormat().resolvedOptions().timeZone};
  const current=editing?preview:plan;
  const valid=current.first>=1 && current.first<=604 && current.end>=current.start && current.end<=datesAfter(current.start,730);
  const days=valid?schedule(current,checks):[];
  const remaining=days.flatMap(d=>d.remaining);
  const total=605-current.first;
  const missed=days.filter(day=>day.date<today).flatMap(d=>d.remaining);
  function patch(p){set({...draft,...p});}
  function toggle(p){
    practice.update(d=>{
      d.checks[p]={done:!d.checks[p]?.done,at:Math.max(Date.now(),(d.checks[p]?.at||0)+1)};
    });
  }
  return <div className="qp-grid">
    <aside>
      <h2>Khatam planner</h2>
      <p>604-page Mushaf · {current.zone}</p>
      {editing?<form onSubmit={e=>{
        e.preventDefault();
        if(valid && days.length && practice.update(d=>{d.plan={...preview,at:Math.max(Date.now(),(d.plan?.at||0)+1)};})) set(null);
      }}>
        <label>Start page<input type="number" required min={1} max={604} value={draft.first || ""} onChange={e=>patch({first:+e.target.value})}/></label>
        <label>Finish by<input type="date" required min={today} max={datesAfter(today,730)} value={draft.end} onChange={e=>patch({end:e.target.value})}/></label>
        <fieldset><legend>Rest days</legend>
          <div className="qp-actions">{weekday.map((name,i)=><button type="button" key={name} aria-pressed={draft.rest.includes(i)}
            onClick={()=>patch({rest:draft.rest.includes(i)?draft.rest.filter(d=>d!==i):[...draft.rest,i]})}>{name}</button>)}</div>
        </fieldset>
        <div className="qp-actions"><button className="qp-primary" disabled={!days.length}>Confirm plan</button>
          {plan && <button type="button" onClick={()=>set(null)}>Cancel</button>}</div>
      </form>:<>
        <h3>{total-remaining.length} of {total} pages</h3>
        <progress max={total} value={total-remaining.length}/>
        <p>Pages {current.first}–604 · Finish by {current.end}</p>
        {!!missed.length && <p role="status">{missed.length} overdue. Preview a new schedule to spread them over the remaining days.</p>}
        <button className="qp-primary" onClick={()=>set({...plan,end:plan.end<today?datesAfter(today,29):plan.end})}>Preview new schedule</button>
      </>}
    </aside>
    <div>
      <h3>{editing?"Preview":"Schedule"} · {remaining.length} pages left</h3>
      <p>{editing?"Completed pages stay checked. Review the dates before confirming.":"Use the checkboxes to record pages you’ve read."}</p>
      {!days.length && <p role="status">{valid && total===skipped.filter(p=>p>=current.first).length?"All selected pages completed.":"Choose a valid page and include at least one reading day."}</p>}
      {days.map(({date,pages,remaining:due})=><details className="qp-day" key={String(!!editing)+date} open={!editing && date===today}>
        <summary>{date===today?"Today":pretty(date)}<span>{due.length?"Page "+intervals(due):"Completed ✓"}</span></summary>
        {!editing && pages.map(page=><div className="qp-row" key={page}>
          <label><input type="checkbox" checked={!!checks[page]?.done} onChange={()=>toggle(page)}/> Page {page}</label>
          <Link to={"/quran/page/"+page}>Read →</Link>
        </div>)}
        {editing && <p>{pages.length} {pages.length===1?"page":"pages"}</p>}
      </details>)}
    </div>
  </div>;
}
