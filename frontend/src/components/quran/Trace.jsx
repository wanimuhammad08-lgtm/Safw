import {traceWords} from "./digital";
import {useRef,useState} from "react";

export default function Trace({text}){
  const words=traceWords(text);
  const [pos,move]=useState(0);
  const [lines,draw]=useState([]);
  const [guide,toggle]=useState(true);
  const active=useRef(null);
  if(!words.length)return <p>Word guide unavailable.</p>;
  function point(e){
    const svg=e.currentTarget;
    const p=svg.createSVGPoint();
    p.x=e.clientX;p.y=e.clientY;
    const transformed=p.matrixTransform(svg.getScreenCTM().inverse());
    return transformed.x.toFixed(1)+","+transformed.y.toFixed(1);
  }
  function jump(i){active.current=null;move(i);draw([]);}
  return <>
    <div className="sg-choose ql-ar" dir="rtl" lang="ar">{words.map((word,i)=>
      <button key={i} aria-pressed={i===pos} onClick={()=>jump(i)}>{word}</button>)}</div>
    <svg className="trace-sheet" aria-label="Trace the selected word with a finger, pen or mouse" viewBox="0 0 440 238"
      onPointerDown={e=>{
        if(active.current!==null || e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);active.current=e.pointerId;
        const xy=point(e);draw(old=>[...old,"M"+xy+"l0.1,0"]);
      }}
      onPointerMove={e=>{
        if(active.current!==e.pointerId)return;
        const xy=point(e);draw(old=>[...old.slice(0,-1),old.at(-1)+" L"+xy]);
      }}
      onLostPointerCapture={e=>{if(active.current===e.pointerId)active.current=null;}}>
      <path d="M20 153H420 M20 68H420" stroke="#c1d8ce" strokeDasharray="6 6"/>
      {guide && <text x="220" y="153" textAnchor="middle" fontSize={Math.min(108,620/words[pos].replace(/\p{M}/gu,"").length)}
        direction="rtl" lang="ar" fill="#a1bdb4">{words[pos]}</text>}
      {lines.map((d,i)=><path key={i} d={d} fill="none" stroke="#074940" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"/>)}
    </svg>
    <div className="qp-actions"><button onClick={()=>toggle(!guide)}>{guide?"Hide":"Show"} guide</button>
      <button disabled={!lines.length} onClick={()=>draw(lines.slice(0,-1))}>Undo</button>
      <button disabled={!lines.length} onClick={()=>jump(pos)}>Clear</button></div>
    <div className="qp-actions">
      <button disabled={!pos} onClick={()=>jump(pos-1)}>Previous word</button>
      <small>{pos+1} / {words.length}</small>
      <button disabled={pos+1===words.length} onClick={()=>jump(pos+1)}>Next word</button>
    </div>
    <small>Ink stays on this screen. Moving to another word clears the sheet.</small>
  </>;
}
