import { useLayoutEffect, useRef } from "react";
import { ChevronUp, ChevronDown, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { limits } from "./passage";

export function ModeIcon({mode}) {
  return <svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.6" y="1.5" width="12.8" height="15" rx="1.45"/>
    {mode==="verse" && <path d="M5.3 5h.2m2.2 0h5M5.3 9h.2m2.2 0h5m-7.4 4h.2m2.2 0h5"/>}
    {mode==="reading" && <path d="M5.3 5h7.4M5.3 8h7.4M5.3 11h7.4M5.3 14h4.3"/>}
    {mode==="arabic" && <path d="M10.8 5.3C7 3.9 5.7 7.8 8.5 8.6m3-1.1c-7.1 2.2-6.1 6.7.2 5.8"/>}
    {mode==="translation" && <path d="M5.7 13 9 4.8l3.3 8.2M7.1 10h3.8"/>}
  </svg>;
}

// Keep both sticky bars in the same state on every frame. Hysteresis near
// the top avoids bouncing between layouts on iOS and on small scrolls.
export function useReaderHeader(locked) {
  const paused=useRef(locked);
  useLayoutEffect(()=>{paused.current=locked;},[locked]);
  useLayoutEffect(()=>{
    const root=document.documentElement;
    let last=Math.max(0,window.scrollY), travel=0;
    root.dataset.readerHeader=last<60?"start":"compact";
    function update() {
      const y=Math.max(0,Math.min(window.scrollY,root.scrollHeight-window.innerHeight));
      const delta=y-last;
      last=y;
      if(paused.current) {travel=0;return;}
      const state=root.dataset.readerHeader;
      let next=state;
      if(y<=40) next="start";
      else if(root.dataset.readerJump) next="compact";
      else if(state==="start") {
        if(y>=60) next="compact";
      } else {
        if(travel*delta<0) travel=0;
        travel+=delta;
        if(travel>=24) next="compact";
        if(travel<=-60) next="full";
      }
      if(next!==state) {
        travel=0;
        root.dataset.readerHeader=next;
      }
    }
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

// A standalone page has adjacent routes. A surah, juz or hizb has
// only the printed pages inside the selected passage.
export function PageArrows({page,pages,unit,area,range}) {
  const standalone=unit==="page";
  const first=standalone?1:pages[0]?.page;
  const last=standalone?limits.page:pages.at(-1)?.page;
  if(!first || first===last || page<first || page>last) return null;

  function step(delta) {
    const next=page+delta;
    if(next<first || next>last) return;
    if(standalone) return range("page",next);
    const target=area.current.querySelector('[data-page="'+next+'"]');
    if(!target) return;
    const behavior=window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth";
    // The logo bar slides back in while moving up. Reserve its final
    // height before starting the animation, even when it is still hidden.
    const reader=area.current.closest(".qr-reader");
    const toolbar=reader.querySelector(".qr-bar").offsetHeight;
    const logo=delta<0 ? document.querySelector(".sf-site-header")?.offsetHeight || 0 : 0;
    const gap=reader.querySelector(".qr-tajweed-key") ? 36 : 12;
    const top=target.getBoundingClientRect().top+window.scrollY-toolbar-logo-gap;
    window.scrollTo({top:Math.max(0,Math.round(top)),behavior});
  }
  return <div className="qr-page-arrows" role="group" aria-label="Mushaf pages">
    {page>first && <button aria-label="Previous page" title={"Page "+(page-1)} onClick={()=>step(-1)}><ChevronUp/></button>}
    {page<last && <button aria-label="Next page" title={"Page "+(page+1)} onClick={()=>step(1)}><ChevronDown/></button>}
  </div>;
}
