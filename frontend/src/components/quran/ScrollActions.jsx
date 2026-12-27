import {useEffect, useRef, useState} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function ScrollActions({children,label,tabs=false}) {
  const rail=useRef();
  const [edges,set]=useState(0);
  const chosen = tabs && children?.find?.(child=>child?.props?.["aria-pressed"])?.key;
  useEffect(()=>{
    const el=rail.current;
    function measure(){
      const end=el.scrollWidth-el.clientWidth;
      set((el.scrollLeft>2?1:0) | (el.scrollLeft<end-2?2:0));
    }
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    for (const item of el.children) observer.observe(item);
    el.addEventListener("scroll",measure,{passive:true});
    const selected=el.querySelector("[aria-pressed=true]");
    if(selected) {
      const left=selected.offsetLeft-(el.clientWidth-selected.offsetWidth)/2;
      if(el.scrollTo && el.scrollLeft && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) el.scrollTo({left,behavior:"smooth"});
      else el.scrollLeft=left;
    }
    measure();
    return ()=>{observer.disconnect();el.removeEventListener("scroll",measure);};
  },[chosen]);
  function shift(dir) {
    rail.current.scrollBy({left:dir*rail.current.clientWidth*.8,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  }
  return <div className="qr-shelf" role="group" aria-label={label}>
    {!!edges && <button className="qr-shift" aria-label="Previous actions" disabled={!(edges&1)} onClick={()=>shift(-1)}><ChevronLeft/></button>}
    <div className={tabs?"qr-study-tabs":"qr-study"} ref={rail}>{children}</div>
    {!!edges && <button className="qr-shift" aria-label="More actions" disabled={!(edges&2)} onClick={()=>shift(1)}><ChevronRight/></button>}
  </div>;
}
