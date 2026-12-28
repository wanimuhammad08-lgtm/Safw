import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Mic, Square, X } from "lucide-react";
import { digits } from "./search";
import { useAuth } from "../../context/AuthContext";

const VoiceClip=lazy(()=>import("./VoiceClip.jsx"));

// Only parse number words inside explicit navigation commands. Ordinary
// English and Arabic text remains editable and is never treated as scripture.
const small="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens="zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
function numberWords(input) {
  const text=input.toLowerCase().trim().replace(/[\s-]+/g," ");
  if(/^\d{1,3}$/.test(text)) return text;
  const words=text.split(" ");
  let n=0;
  if(words[1]==="hundred" && /^[1-9]$/.test(small.indexOf(words[0]))) {
    n=small.indexOf(words.shift())*100;
    words.shift();
    if(!words.length) return String(n);
    if(words[0]==="and") words.shift();
  }
  const unit=small.indexOf(words[0]),ten=tens.indexOf(words[0]);
  if(words.length===1 && unit>=0) return String(n+unit);
  if(ten<2 || words.length>2) return null;
  const end=words.length===1?0:small.indexOf(words[1]);
  return end>=0 && end<=9?String(n+ten*10+end):null;
}

export function spokenQuery(text) {
  const clean=digits(text).slice(0,200).replace(/[.?!،؟]+$/, "").trim();
  const command=clean.replace(/[,،]\s*/g," ").replace(/\s+/g," ");
  const ayah=command.match(/^(?:(?:surah?|chapter|سورة)\s+)?(.+?)\s+(?:verse|ayah?|آية|الآية|ايه|آيه|اية)\s+(.+)$/i);
  if(ayah) {
    const s=numberWords(ayah[1]),n=numberWords(ayah[2]);
    if(s && n) return s+":"+n;
  }
  const unit=command.match(/^(page|juz|hizb|صفحة|جزء|حزب|الصفحة|الجزء|الحزب|chapter|surah?|سورة)\s+(.+)$/i);
  if(!unit) return clean;
  const name=unit[1].toLowerCase().replace(/^ال/,"");
  const label=({صفحة:"page",جزء:"juz",حزب:"hizb"})[name] || name;
  const n=numberWords(unit[2]);
  if(/^(surah?|chapter|سورة)$/.test(label)) return n || unit[2];
  return n?label+" "+n:clean;
}

const errors = {
  "not-allowed":"Microphone access denied. Allow it in browser settings or type your search.",
  "service-not-allowed":"This browser has disabled speech recognition. Type your search instead.",
  "audio-capture":"Microphone unavailable. Check the device or type your search.",
  "no-speech":"No speech detected. Try again.",
  network:"Speech recognition could not connect. Try again or type your search.",
};

export default function VoiceSearch({onText, value}) {
  const token=useAuth()?.session?.access_token;
  const [backup,setBackup]=useState(false);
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
    setBackup(false);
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
        if (abort) {try {mic.abort();} catch { /* Already closed by the browser. */ }}
      }
      if (label) {listen(false);message(label);}
    };
    try {
      mic=new Recognition();
      mic.lang=lang;
      mic.continuous=false;
      mic.interimResults=true;
      session.current={initial:value,cancel:()=>finish("",true),stop:()=>{
        try {mic.stop();} catch {finish(errors["audio-capture"],true);}
      }};
      mic.onresult=e=>{
        const result=e.results[e.resultIndex ?? 0];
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
      <>
        <div className="flex items-center justify-between gap-2 mb-2">
          <select className="bg-transparent min-w-0 p-1" aria-label="Voice language" value={lang} disabled={listening} onChange={e=>language(e.target.value)}>
            <option value="ar-SA">العربية</option><option value="en-US">English</option>
          </select>
          {Recognition && !backup && <button type="button" onClick={listening?()=>session.current?.stop():start} className="inline-flex items-center gap-2 bg-primary text-primary-foreground rounded-full py-2 px-3">
            {listening?<><Square size={14} className="motion-safe:animate-pulse"/>Stop</>:<><Mic size={15}/>Start</>}
          </button>}
        </div>
        {!backup && (Recognition?<p className="text-muted-foreground break-words" dir="auto" role="status">{status || "Your browser may send audio to its speech service. Safw only receives text."}</p>
        : <p role="status">Speech recognition is unavailable in this browser. You can type or use keyboard dictation.</p>)}
        {token && !listening && window.OfflineAudioContext && <>
          <button type="button" className="text-primary font-semibold py-2" aria-expanded={backup} onClick={()=>setBackup(!backup)}>
            {backup?"Back to browser search":"Use a recording instead"}
          </button>
          {backup && <Suspense fallback={<p>Loading…</p>}><VoiceClip key={value} token={token} lang={lang}
            done={text=>{close();onText(spokenQuery(text));}}/></Suspense>}
        </>}
      </>
    </div>}
  </>;
}
