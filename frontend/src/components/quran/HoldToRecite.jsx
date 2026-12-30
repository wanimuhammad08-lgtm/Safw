import {useEffect,useRef,useState} from "react";
import {ChevronLeft,Mic,Square} from "lucide-react";

// A press starts a latched listening session. Releasing that same press must
// never immediately toggle the newly started session back off.
export default function HoldToRecite({listening,finished,disabled,start,stop,next,notice,manual}){
  const timer=useRef(null),engaged=useRef(false),gesture=useRef(null);
  const [holding,hold]=useState(false);
  function cancel(){
    clearTimeout(timer.current);timer.current=null;
    gesture.current=null;hold(false);
  }
  useEffect(()=>{
    window.addEventListener("blur",cancel);
    document.addEventListener("visibilitychange",cancel);
    return ()=>{
      clearTimeout(timer.current);
      window.removeEventListener("blur",cancel);
      document.removeEventListener("visibilitychange",cancel);
    };
  },[]);
  function arm(){
    if(listening||finished||disabled||manual||timer.current!==null)return;
    engaged.current=false;hold(true);
    timer.current=setTimeout(()=>{
      cancel();
      if(!document.hidden){engaged.current=true;start();}
    },550);
  }
  const label=listening?"Stop listening":finished?"Continue to next page":manual?"Manual practice":"Hold to recite";
  return <button type="button" className={"rc-mic"+(holding?" holding":"")+(listening?" active":"")} aria-label={label} title={label}
    disabled={disabled} onContextMenu={e=>e.preventDefault()}
    onPointerDown={e=>{
      if(e.button!==0 || e.isPrimary===false)return;
      engaged.current=false;
      gesture.current=[e.clientX,e.clientY];
      e.currentTarget.setPointerCapture?.(e.pointerId);
      arm();
    }}
    onPointerMove={e=>{
      const p=gesture.current;
      if(p && Math.hypot(p[0]-e.clientX,p[1]-e.clientY)>18){cancel();engaged.current=true;}
    }}
    onPointerUp={cancel} onLostPointerCapture={cancel} onPointerCancel={cancel}
    onKeyDown={e=>{
      if(e.key!==" " && e.key!=="Enter")return;
      e.preventDefault();
      if(e.repeat)return;
      engaged.current=false;
      if(listening)stop();else if(finished)next();else if(manual)start();else arm();
    }}
    onKeyUp={e=>{if(e.key===" " || e.key==="Enter"){e.preventDefault();cancel();}}}
    onBlur={cancel}
    onClick={()=>{
      if(engaged.current){engaged.current=false;return;}
      if(listening)stop();else if(finished)next();else if(manual)start();
      else notice("Hold the microphone until listening starts. Tap to pause.");
    }}>
    {listening?<Square fill="currentColor"/>:finished?<ChevronLeft/>:<Mic/>}
  </button>;
}
