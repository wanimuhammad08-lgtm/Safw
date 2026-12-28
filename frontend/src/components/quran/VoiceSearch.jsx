import { useEffect, useRef, useState } from "react";
import { Mic, Square, X } from "lucide-react";
import { digits } from "./search";

// Recognition output is a draft query, never a verse or a citation.
export function spokenQuery(text) {
  const clean = digits(text).replace(/[.?!،؟]+$/, "");
  const ayah = clean.match(/^(?:(?:surah?|chapter|سورة)\s+)?(\d{1,3})\s+(?:verse|ayah?|آية|الآية)\s+(\d{1,3})$/i);
  if (ayah) return ayah[1]+":"+ayah[2];
  return clean.replace(/^(surah?|سورة)\s+/i,"").replace(/^صفحة\s+/,"page ")
    .replace(/^جزء\s+/,"juz ").replace(/^حزب\s+/,"hizb ").slice(0,200);
}

const errors = {
  "not-allowed":"Microphone access denied. Allow it in browser settings or type your search.",
  "service-not-allowed":"This browser has disabled speech recognition. Type your search instead.",
  "audio-capture":"Microphone unavailable. Check the device or type your search.",
  "no-speech":"No speech detected. Try again.",
  network:"Speech recognition could not connect. Try again or type your search.",
};

export default function VoiceSearch({onText, value}) {
  const [open,show] = useState(false);
  const [listening,listen] = useState(false);
  const [lang,language] = useState("ar-SA");
  const [status,message] = useState("");
  const session = useRef(null);
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  useEffect(()=>()=>session.current?.cancel(),[]);
  useEffect(()=>{
    if (session.current && session.current.initial !== value) {
      session.current.cancel();
      listen(false);
      show(false);
    }
  },[value]);

  function close() {
    session.current?.cancel();
    listen(false);
    show(false);
    message("");
  }
  function start() {
    if (!Recognition || session.current) return;
    let mic,timer;
    const finish = (label,abort=false) => {
      clearTimeout(timer);
      session.current=null;
      if (mic) {
        mic.onresult=mic.onerror=mic.onend=null;
        if (abort) mic.abort();
      }
      if (label) {listen(false);message(label);}
    };
    try {
      mic=new Recognition();
      mic.lang=lang;
      mic.continuous=false;
      mic.interimResults=true;
      session.current={initial:value,cancel:()=>finish("",true),stop:()=>mic.stop()};
      mic.onresult=e=>{
        const result=e.results[e.resultIndex];
        const text=result?.[0]?.transcript?.trim();
        if (!text) return;
        if (!result.isFinal) {message(text);return;}
        finish("",true);
        listen(false);
        show(false);
        message("");
        onText(spokenQuery(text));
      };
      mic.onerror=e=>finish(errors[e.error] || "Voice search unavailable. Try typing instead.",true);
      mic.onend=()=>finish(errors["no-speech"]);
      listen(true);
      message("Listening…");
      timer=setTimeout(()=>finish("Listening timed out. Try again.",true),15000);
      mic.start();
    } catch {finish("Voice search unavailable. Try typing instead.",true);}
  }
  return <>
    <button type="button" className="absolute right-1 top-1/2 -translate-y-1/2 grid place-items-center h-10 w-10 text-primary rounded-full hover:bg-primary/10"
      aria-expanded={open} aria-label={open?"Close voice search":"Voice search"} onClick={open?close:()=>show(true)}>
      {open?<X size={18}/>:<Mic size={18}/>}
    </button>
    {open && <div className="absolute top-full inset-x-0 z-30 mt-1 rounded-xl border border-border bg-card p-3 shadow-md text-sm">
      {Recognition ? <>
        <div className="flex items-center justify-between gap-2 mb-2">
          <select className="bg-transparent min-w-0 p-1" aria-label="Voice language" value={lang} disabled={listening} onChange={e=>language(e.target.value)}>
            <option value="ar-SA">العربية</option><option value="en-US">English</option>
          </select>
          <button type="button" onClick={listening?()=>session.current?.stop():start} className="inline-flex items-center gap-2 bg-primary text-primary-foreground rounded-full py-2 px-3">
            {listening?<><Square size={14} className="motion-safe:animate-pulse"/>Stop</>:<><Mic size={15}/>Start</>}
          </button>
        </div>
        <p className="text-muted-foreground break-words" dir="auto" role="status">{status || "Your browser may send audio to its speech service. Safw only receives text."}</p>
      </> : <p role="status">Speech recognition is unavailable in this browser. You can type or use keyboard dictation.</p>}
    </div>}
  </>;
}
