import {ChevronLeft,Mic,Square} from "lucide-react";

export default function ReciteButton({listening,finished,disabled,start,stop,next,manual}){
  const label=listening?"Stop listening":finished?"Continue to next page":manual?"Manual practice":"Start listening";
  return <button type="button" className={"rc-mic"+(listening?" active":"")} aria-label={label} title={label}
    disabled={disabled} onClick={listening?stop:finished?next:start}
    onKeyDown={e=>{if(e.repeat)e.preventDefault();}}>
    {listening?<Square fill="currentColor"/>:finished?<ChevronLeft/>:<Mic/>}
  </button>;
}
