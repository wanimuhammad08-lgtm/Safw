import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useResource} from "./library";
import {adjacent,journeyItem,journeySteps,currentSource,putStudy} from "./studyData";
import {Passage} from "./StudyDesk";

function Pace(){
  const [end,set]=useState(0),[minutes,choose]=useState(5);
  const [now,tick]=useState(Date.now);
  useEffect(()=>{
    if(!end)return;
    const update=()=>tick(Date.now());
    const timer=setInterval(update,1000);
    document.addEventListener("visibilitychange",update);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",update);};
  },[end]);
  const remaining=Math.max(0,Math.ceil((end-now)/1000));
  return <div className="qp-actions">
    {end?<><strong>{remaining?Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0"):"Time reached"}</strong>
      <button onClick={()=>set(0)}>Clear timer</button></>:<>
      <label className="mt-0">Minutes<select value={minutes} onChange={e=>choose(Number(e.target.value))}>
        {[5,10,15,20].map(n=><option key={n}>{n}</option>)}</select></label>
      <button onClick={()=>{const at=Date.now();tick(at);set(at+60000*minutes);}}>Start session</button>
    </>}
  </div>;
}

const refs=({start,end})=>start===end?start:start+" – "+end;
function Step({id,record,update}){
  const step=journeyItem(id);
  const {data,error,retry}=useResource("topics/"+step.topic+"?page="+step.page);
  const group=currentSource(data,step);
  const key=record.cursor||step.start;
  const move=cursor=>update(id,record.state,cursor);
  const done=key===step.end;
  return <section className="ql-group">
    {!data && !error?<p role="status">Checking the source…</p>:group?<><small>{data.title} · {data.authority}</small>
      <h2>{group.title}</h2><p>{refs(step)}</p>
      <Passage value={key}/>
      {step.start!==step.end && <div className="qp-actions">
        <button disabled={key===step.start} onClick={()=>move(adjacent(key,-1))}>Previous ayah</button>
        <button disabled={done} onClick={()=>move(adjacent(key,1))}>Next ayah</button>
      </div>}
      <div className="qp-actions">
        <Link to={"/quran/study?ref="+key}>Study this verse</Link>
        {record.state==="pending"?<>
          <button className="qp-primary" onClick={()=>update(id,"done")}>Mark complete</button>
          <button onClick={()=>update(id,"skipped")}>Skip</button></>:
          <button onClick={()=>update(id,"pending")}>Return to list</button>}
      </div>
    </>:<div role="alert">This step is paused. Its source couldn’t be confirmed.
      <button className="qp-primary" onClick={retry}>Retry</button></div>}
    <button className="underline text-sm py-3" onClick={()=>update(id,"remove")}>Remove from list</button>
  </section>;
}

export default function TopicJourney({study}){
  const [selection,pick]=useState("");
  const rows=journeySteps(study.data);
  const pending=rows.filter(([,x])=>x.state==="pending");
  const current=rows.find(([id])=>id===selection)||pending[0]||rows[0];
  function update(id,state,cursor){
    const prior=study.data.journey[id];
    const value=state==="remove"?{deleted:true}:{...prior,state,cursor:cursor||prior.cursor};
    if(study.update(d=>putStudy(d,"journey",id,prior,value)))pick(cursor?id:"");
  }
  return <>
    <Link className="ql-ref" to="?tab=topics">← Choose topics</Link>
    <h2>My Quran journey</h2>
    <p>{pending.length} remaining · {rows.filter(([,x])=>x.state==="done").length} complete · {rows.filter(([,x])=>x.state==="skipped").length} skipped · <span role="status">{study.status}</span>
      {study.syncNow && <button className="ml-2 underline py-2" disabled={study.status==="Syncing…"} onClick={study.syncNow}>Sync now</button>}
    </p>
    {current?<div className="qp-grid ql-journey">
      <aside><h3>Reading list</h3>
        <div className="ql-steps">
        {rows.map(([id,row],i)=><button key={id} className="qp-row w-full text-left" aria-pressed={id===current[0]} onClick={()=>pick(id)}>
          <span className={id===current[0]?"font-bold underline":""}>{i+1}. {refs(journeyItem(id))}</span><small>{row.state}</small>
        </button>)}
        </div>
        <Pace/><small>Optional timer for this page. Your progress only changes when you mark a step.</small>
      </aside>
      <Step key={current[0]} id={current[0]} record={current[1]} update={update}/>
    </div>:<p>Choose a topic and save a passage to start a reading list.</p>}
  </>;
}
