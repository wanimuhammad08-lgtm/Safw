import { useEffect, useRef } from "react";
import { ChevronUp, ChevronDown, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { limits } from "./passage";

// A short upward gesture returns the reader controls. Keep going to see the
// site navigation. Use a distance threshold so trackpad jitter is ignored.
export function useReaderHeader(locked) {
  const paused=useRef(locked);
  useEffect(()=>{paused.current=locked;},[locked]);
  useEffect(()=>{
    const root=document.documentElement;
    let last=window.scrollY, direction=0, travel=0, started=0;
    function update() {
      const y=Math.max(0,window.scrollY);
      const delta=y-last;
      last=y;
      if(paused.current) return;
      if(y<=90) {root.dataset.readerHeader="start";travel=0;direction=0;return;}
      if(root.dataset.readerJump) {
        root.dataset.readerHeader="compact";
        direction=0;travel=0;return;
      }
      if(!delta) return;
      if(direction!==Math.sign(delta)) {travel=0;direction=Math.sign(delta);started=performance.now();}
      travel+=Math.abs(delta);
      if(direction>0 && travel>=28) root.dataset.readerHeader="compact";
      if(direction<0 && travel>=14 && root.dataset.readerHeader!=="full") {
        root.dataset.readerHeader=travel>=128 && performance.now()-started>=180?"full":"compact";
      }
    }
    root.dataset.readerHeader=last<=90?"start":"compact";
    window.addEventListener("scroll",update,{passive:true});
    return ()=>{window.removeEventListener("scroll",update);delete root.dataset.readerHeader;};
  },[]);
}

export function RangeEnd({unit,id}) {
  const label=unit[0].toUpperCase()+unit.slice(1);
  return <nav className="qr-ending" aria-label={label+" navigation"}>
    <div>
      {id>1 && <Link to={"/quran/"+unit+"/"+(id-1)}>Previous {unit}</Link>}
      <button onClick={()=>window.scrollTo({top:0,behavior:"instant"})}><RotateCcw/>Read again</button>
      {id<limits[unit] && <Link to={"/quran/"+unit+"/"+(id+1)}>Next {unit}</Link>}
    </div>
  </nav>;
}

export function PageArrows({page,area,range}) {
  function step(delta) {
    const target=area.current.querySelector('[data-page="'+(page+delta)+'"]');
    if(target) target.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    else range("page",page+delta);
  }
  return <div className="qr-page-arrows" role="group" aria-label="Mushaf pages">
    <button aria-label="Previous page" disabled={page<=1} onClick={()=>step(-1)}><ChevronUp/></button>
    <button aria-label="Next page" disabled={page>=604} onClick={()=>step(1)}><ChevronDown/></button>
  </div>;
}
