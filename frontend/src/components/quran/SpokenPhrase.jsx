import {useEffect,useRef,useState} from "react";
import {Mic,Square} from "lucide-react";

// The transcript is editable search input only. Results come from the source index.
export default function SpokenPhrase({Recognition,lang,done}){
  const control=useRef(null);
  const [active,set]=useState(false);
  const [message,say]=useState("");
  useEffect(()=>()=>control.current?.cancel(),[lang]);
  function start(){
    if(control.current || document.hidden)return;
    let mic,timer;
    function finish(message="",text){
      if(control.current!==session)return;
      control.current=null;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",hide);
      window.removeEventListener("pagehide",cancel);
      if(mic){
        mic.onresult=mic.onerror=mic.onend=null;
        try{mic.abort();}catch{/* already stopped */}
      }
      set(false);say(message);
      if(text)done(text);
    }
    const cancel=()=>finish("Listening stopped.");
    const hide=()=>{if(document.hidden)cancel();};
    const session={cancel,stop(){
      try{mic.stop();}catch{cancel();}
    }};
    control.current=session;
    try{
      mic=new Recognition();
      mic.lang=lang==="ar"?"ar-SA":"en-US";
      mic.continuous=false;
      mic.interimResults=false;
      mic.onresult=event=>{
        const result=event.results[event.resultIndex];
        if(!result?.isFinal)return;
        const text=result[0]?.transcript?.trim();
        if(!text || text.length>180)return finish("Try a shorter phrase.");
        finish("",text);
      };
      mic.onend=()=>finish("No clear speech. Try again or type the words.");
      mic.onerror=e=>finish(e.error==="not-allowed"?"Allow microphone access to search by voice.":
        "Speech recognition is unavailable. Try another browser or type the words.");
      document.addEventListener("visibilitychange",hide);
      window.addEventListener("pagehide",cancel);
      timer=setTimeout(()=>finish("Listening ended. Try a shorter phrase."),20000);
      set(true);say("Listening…");mic.start();
    }catch{finish("Could not start speech recognition. Type your phrase instead.");}
  }
  return <>
    <p>Your browser may send speech to its recognition service. Review the words before searching.</p>
    <div className="qp-actions">{active?<button className="qp-primary" onClick={()=>control.current?.stop()}><Square/>Stop</button>:
      <button className="qp-primary" onClick={start}><Mic/>Start listening</button>}</div>
    <small role="status">{message}</small>
  </>;
}
