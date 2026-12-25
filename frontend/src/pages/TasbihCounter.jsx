import { Root, Trigger, Portal, Content } from "@radix-ui/react-popover";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, ChevronDown, Palette, RotateCcw, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PRESETS as library } from "@/lib/dhikr";
import "./tasbih.css";

// Keep the original personal counter goals separate from the full dua library.
const PRESETS = [33,33,34,100,100,100,100,100,100,3,100,100,100].map((target,i) => ({
  ...library[i], target,
  ...(i<3 ? {source:"muslim-corpus",ref:"596a",narrator:"Ka‘b ibn Ujrah",occasion:"After obligatory prayer"} : {}),
  ...(i===4 ? {
    label:"SubhanAllahil Azeem wa bihamdihi", arabic:"سُبْحَانَ اللّٰهِ الْعَظِيمِ وَبِحَمْدِهِ",
    source:"hadeethenc", ref:"3464", narrator:"Jabir ibn Abdullah", occasion:"Praise",
    meaning:"Glory and praise be to Allah, the Most Great."
  } : {})
}));

const scenes = [
  ["Sunset","#452235","#a54e57","#ffb06c","#331929","#ffdda0"],
  ["Forest","#092b2c","#286060","#94b9a1","#082928","#def3c6"],
  ["Night Sky","#14152e","#30305a","#a57899","#12152d","#ffeccc"],
  ["Dawn","#372841","#835a79","#f7bf93","#302138","#ffebbe"],
  ["Ocean Blue","#0c263e","#184e74","#79b4c9","#0a263b","#ffe6ad"],
  ["Emerald Night","#082523","#125151","#5a9787","#092622","#ffe5ad"],
  // Append to preserve saved scene indices.
  ["Mint","#fffefa","#f4f9f6","#daeee4","#092622","#ffe5ad"]
];
const mintScene = scenes.findIndex(([name]) => name === "Mint");
const targets = [1,3,7,10,33,34,99,100,200,500,1000];
const settings = ([,top,middle,base,ink,gold]) => ({
  "--sky":"linear-gradient(180deg,"+top+" 0%,"+middle+" 57%,"+base+" 92%)",
  "--land":ink,"--gold":gold,"--middle":middle
});
const saved = (key,choices,defaultIndex) => {
  try {
    const raw = localStorage.getItem(key);
    return raw && choices[Number(raw)] ? Number(raw) : defaultIndex;
  } catch {
    return defaultIndex;
  }
};

function Landscape({theme,preview=false}) {
  const id = (preview ? "preview" : "main")+theme;
  const night = [2,4,5,mintScene].includes(theme);
  const forest = [1,5,mintScene].includes(theme);
  return <div className="tasbih-art" aria-hidden="true">
    {night && Array.from({length:65},(_,i) => <i key={i} style={{left:(i*61.7%100)+"%",top:(i*i*23.8%82)+"%",opacity:.15+i%7/10}}/>)}
    <svg viewBox="0 0 600 245" preserveAspectRatio="xMidYMax slice">
      <defs>
        <radialGradient id={id+"halo"}><stop stopColor="var(--gold)" stopOpacity=".5"/><stop offset="1" stopColor="var(--gold)" stopOpacity="0"/></radialGradient>
        <g id={id+"minaret"}>
          <path d="M-4 0V-67H4V0M-5 -68L0 -88L5 -68M-7 -55H7L4 -50H-4ZM-6 -67H6V-64H-6Z"/>
          <path d="M-1 -60H1V-56H-1ZM-1 -45H1V-39H-1Z" fill="var(--gold)"/>
        </g>
        <g id={id+"pine"}><path d="M0 0L-12 0L-6 -15L-11 -13L-5 -27L-9 -25L0 -47L9 -25L5 -27L11 -13L6 -15L12 0Z"/></g>
      </defs>
      <circle cx="438" cy="100" r="98" fill={"url(#"+id+"halo)"}/>
      {night ? <path fill="var(--gold)" d="M436 76A24 24 0 1 0 461 110A22 22 0 0 1 436 76"/> :
        <circle cx="438" cy="100" r="32" fill="var(--gold)"/>}
      <g fill="var(--land)">
        <path opacity=".28" d="M0 138L80 73L165 140L202 120L272 161L383 100L455 144L542 65L600 119V245H0Z"/>
        <path opacity=".46" d="M0 126L70 109L166 161L222 151L309 174L376 157L437 162L550 104L600 130V245H0Z"/>
        <path opacity=".72" d="M0 100Q90 149 224 179T600 130V245H0Z"/>
        <g transform="translate(117 182)">
          <use href={"#"+id+"minaret"} x="-46"/><use href={"#"+id+"minaret"} x="45"/>
          <path d="M-52 0V-23H-28V-28H28V-23H52V0ZM-28 -29C-34 -45 -12 -47 0 -64C12 -47 34 -45 28 -29ZM-1 -58V-70H1V-58Z"/>
          {[-36,-24,-12,0,12,24,36].map(x => <path key={x} transform={"translate("+x+" -3)"} fill="var(--gold)" d="M-3 0V-9Q-3 -13 0 -15Q3 -13 3 -9V0Z"/>)}
        </g>
        <path d="M0 164Q130 184 213 181T400 192T600 147V245H0Z"/>
        {forest && Array.from({length:27},(_,i) => <use key={i} href={"#"+id+"pine"} transform={"translate("+(i<6?i*12:300+i*12)+" "+(i<6?180:214-i*1.7)+") scale("+(0.6+i%4*.35)+")"}/>)}
      </g>
      {!forest && <g stroke="var(--gold)" strokeLinecap="round" opacity=".44">
        {Array.from({length:15},(_,i) => <path key={i} d={"M"+(427+Math.sin(i*8)*19)+" "+(188+i*3)+"h"+(8+i%4*7)}/>)}
      </g>}
    </svg>
  </div>;
}

function Source({item}) {
  if (item.source==="quran-uthmani") {
    const [surah,ayah] = item.ref.split(":");
    return <Link to={"/quran/"+surah+"#ayah="+ayah}>Quran {item.ref}</Link>;
  }
  if (item.source==="hadeethenc") return <>
    <a href="https://hadeethenc.com/en/browse/hadith/4201" target="_blank" rel="noreferrer">Jami at-Tirmidhi {item.ref} · {item.narrator} · Sahih according to HadeethEnc</a>
    <a href="https://sunnah.com/tirmidhi:3464" target="_blank" rel="noreferrer">Darussalam grades this report Da‘if</a>
  </>;
  const bukhari = item.source === "bukhari-corpus";
  return <a href={"https://sunnah.com/"+(bukhari ? "bukhari:" : "muslim:")+item.ref} target="_blank" rel="noreferrer">
    {bukhari ? "Sahih al-Bukhari " : "Sahih Muslim "}{item.ref} · {item.narrator}
  </a>;
}

export default function TasbihCounter() {
  const navigate = useNavigate();
  const [preset,select] = useState(() => saved("dg_tasbih_preset",PRESETS,0));
  const [theme,paint] = useState(() => saved("dg_tasbih_bg",scenes,mintScene));
  const [menu,open] = useState("");
  const [choosing,setChoosing] = useState(false);
  const [query,search] = useState("");
  const [total,count] = useState(0);
  const item = PRESETS[preset];
  const [target,setTarget] = useState(item.target);
  const progress = total % target;
  const loop = Math.floor(total/target);
  const close = () => {open("");setChoosing(false);search("");};
  const reset = value => {count(0);setTarget(value);close();};
  function tap() {
    count(n=>n+1);
    if (navigator.vibrate) navigator.vibrate(12);
  }
  useEffect(() => {
    if (menu || choosing) return;
    function onKey(event) {
      if (event.repeat || event.target.closest?.("button,input,a")) return;
      if (event.code==="Space" || event.code==="Enter") {event.preventDefault();tap();}
    }
    window.addEventListener("keydown",onKey);
    return () => window.removeEventListener("keydown",onKey);
  },[menu,choosing]);
  const options = PRESETS.map((p,i)=>({...p,i})).filter(p =>
    [p.i===9?"Sayyidul Istighfar":"",p.label,p.occasion,p.meaning,p.arabic,p.ref].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const style = settings(scenes[theme]);
  return <main className="tasbih" data-mint={theme === mintScene} style={style}>
    <Landscape theme={theme}/>
    <header>
      <button aria-label="Back" onClick={() => window.history.state?.idx ? navigate(-1) : navigate("/")}><ArrowLeft size={20}/></button>
      <h1>Tasbih</h1><button onClick={() => open("Background")}><Palette size={16}/>Background</button>
    </header>
    <div className="tasbih-body">
      <Root open={choosing} onOpenChange={v=>{setChoosing(v);search("");}}>
        <Trigger className="dhikr-picker" aria-label="Choose dhikr">
          <span className="font-naskh" dir="rtl" lang="ar">{item.arabic}</span><ChevronDown size={19}/>
        </Trigger>
        <Portal><Content aria-label="Choose dhikr" className="dhikr-dropdown" style={style} sideOffset={8}
          collisionPadding={12} onOpenAutoFocus={e=>e.preventDefault()}>
          <label className="search-dhikr"><Search size={16}/><input placeholder="Find a dhikr" aria-label="Search dhikr" value={query} onChange={e=>search(e.target.value)}/></label>
          <div className="dhikr-options">
            {!options.length && <p>No matching dhikr.</p>}
            {options.map(p => <div className="dhikr-option" key={p.i}><button className="dhikr-choice" aria-pressed={preset===p.i}
              onClick={() => {select(p.i);localStorage.setItem("dg_tasbih_preset",String(p.i));reset(p.target);}}>
              <small>{p.occasion} · {p.target}{p.i===preset && <Check size={17}/>}</small>
              <span dir="rtl" lang="ar" className="font-naskh">{p.arabic}</span>
              <span>{p.i===9?"Sayyidul Istighfar":p.label}</span>
            </button><small data-source={p.source}><Source item={p}/></small></div>)}
          </div>
        </Content></Portal>
      </Root>
      <div className="dhikr-text" key={preset}>
        <p>{item.label}</p>
        <p>{item.meaning}</p>
      </div>
      <button className="tasbih-ring" aria-label="Tap to count" onClick={tap}>
        <svg viewBox="0 0 240 240" aria-hidden="true">
          <circle cx="120" cy="120" r="117" stroke="currentColor" strokeOpacity=".3" fill="none"/>
          <circle cx="120" cy="120" r="106" stroke="currentColor" strokeOpacity=".16" strokeWidth="3" fill="none"/>
          <circle cx="120" cy="120" r="106" pathLength="100" stroke="currentColor" fill="none" strokeWidth="3" strokeLinecap="round"
            transform="rotate(-90 120 120)" strokeDasharray={(total && !progress ? 100 : 100*progress/target)+" 100"}/>
          {Array.from({length:40},(_,i) => <circle key={i} cx="120" cy="8" r={i%5===0 ? 1.6 : .7} fill="currentColor" transform={"rotate("+i*9+" 120 120)"}/>)}
        </svg>
        <strong aria-live="polite">{String(total && !progress ? target : progress).padStart(2,"0")}</strong>
        <span>{total && !progress ? "Round complete" : "Tap to count"}</span>
      </button>
      <div className="tasbih-tools">
        <button onClick={() => open("Target count")}>Target {target}<ChevronDown size={15}/></button>
        <span>Loop {loop}</span>
        <button onClick={() => count(0)}><RotateCcw size={15}/>Reset</button>
      </div>
    </div>
    <Dialog open={!!menu} onOpenChange={close}>
      <DialogContent className="sf-sheet tasbih-panel" style={style}>
        <DialogTitle>{menu}</DialogTitle>
        <DialogDescription className="sr-only">Select an option for this counter.</DialogDescription>
        <div className="sheet-reader">
          {menu==="Background" && <div className="scene-grid">{scenes.map((s,i) =>
            <button key={s[0]} data-mint={i === mintScene} style={settings(s)} aria-pressed={theme===i} onClick={() => {paint(i);localStorage.setItem("dg_tasbih_bg",String(i));close();}}>
              <Landscape theme={i} preview/><span>{s[0]} {theme===i && <Check size={15}/>}</span>
            </button>)}</div>}
          {menu==="Target count" && <>
            <p className="mb-4 text-sm">Choose a personal target to start a new round. These choices are counting aids.</p>
            <div className="target-grid">{targets.map(n => <button key={n} aria-pressed={n===target} onClick={() => reset(n)}>{n}</button>)}</div>
          </>}
        </div>
      </DialogContent>
    </Dialog>
  </main>;
}
