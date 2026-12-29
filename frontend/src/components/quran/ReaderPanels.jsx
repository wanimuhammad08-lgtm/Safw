import { useState } from "react";
import { Root, Portal, Overlay, Content, Title, Close } from "@radix-ui/react-dialog";
import { X, ChevronRight, Download, Play, Volume2 } from "lucide-react";
import { toast } from "sonner";
import ReaderRail from "./ReaderRail";
import { credit, plain } from "./reader";
import SettingsSidebar, { Choices, PlaybackSpeed, Toggle } from "./SettingsSidebar";
import { AdvancedCopy, ShareVerse } from "./ShareVerse";
import { Places, Compare } from "./ReaderLibrary";
import StudyDialog from "./StudyDialog";
import VerseNote from "./VerseNote";
import MarkPanel from "./MarkPanel";
import WordDialog from "./WordDialog";
import TafsirModal from "./TafsirModal";

const titles = { Arabic:"Reading settings", Translation:"Reading settings", Words:"Reading settings", Audio:"Reading settings",
  places:"Reading bookmarks", share:"Share verse", navigate:"Go to", repeat:"Repeat", info:"Surah Info", tafsir:"Tafsir", footnote:"Translation footnote",
  highlight:"Personal highlight", playback:"Playback options", feedback:"Translation feedback", study:"Related content", lessons:"Lessons", reflections:"Reflections", answers:"Answers", hadith:"Hadith", related:"Related verses", words:"Word by word", note:"Private note", embed:"Embed verse",advanced:"Advanced copy", compare:"Pin & compare" };

function Navigation({panel,verses,...props}) {
  const [tab,select]=useState(panel.tab || "Surah");
  return <ReaderRail {...props} {...{tab,select,verses}} mobile here={verses[panel.n-1]}/>;
}

function RepeatPanel({ panel, verses, play, close, single, first=1, last=verses.length }) {
  const { n,plan } = panel;
  const [mode,setMode] = useState(plan && plan.to !== plan.from ? "range" : "single");
  const [from,setFrom] = useState(plan?.from || n);
  const [to,setTo] = useState(plan?.to || Math.min(n+1,last));
  const [each,setEach] = useState(plan?.each || 1);
  const [times,setTimes] = useState(plan && (plan.times!==1 || plan.each!==1) ? plan.times : 3);
  const [delay,setDelay] = useState(plan?.delay || 0);
  const range = mode==="range";
  const choose = (label,value,set,values) => <label>{label}<select value={value} onChange={e=>set(+e.target.value)}>
    {values.map(i=><option key={i} value={i}>{i===0 && set===setTimes ? "Continuous" : i}</option>)}
  </select></label>;
  const nums = verses.slice(first-1,last).map(v=>v.verse_number);
  return <>
    {!single && <Choices label="Repeat mode" value={mode} change={setMode} choices={{single:"Single verse",range:"Range"}}/>}
    <div className="qr-scroll">
      {!single && choose(range?"From":"Verse",from,i=>{setFrom(i);setTo(Math.max(i,to));},nums)}
      {range && choose("Through",to,setTo,nums.slice(from-first))}
      {choose(range?"Play range (times)":"Play verse (times)",times,setTimes,[1,2,3,4,5,7,10,15,20,30,50,100,0])}
      {range && choose("Play each verse (times)",each,setEach,[1,2,3,4,5,7,10,15,20])}
      {choose("Delay between verses (seconds)",delay,setDelay,[0,1,2,3,4,5,10,15,30])}
    </div>
    <button className="qr-primary" onClick={()=>{play(from,{from,to:range?to:from,each:range?each:1,times,delay});close();}}><Play/>Start playback</button>
  </>;
}

function VerseTools({ practice, single, panel, open, prefs, save, verses, editions, chapter, player, play, close }) {
  const { kind, n } = panel;
  const v = verses[n-1], key = v.verse_key;

  const url = "https://quran.com/" + chapter.number + "/" + n;
  const link = (name,action) => <button key={name} onClick={action}>{name}<ChevronRight/></button>;
  if (kind==="feedback") return <div className="qr-scroll">
    {v.translations.map(t=><div className="qr-resource" key={t.resource_id}>
      <strong>{credit(editions,t.resource_id)}</strong>
      <p dir="auto">{plain(t.text)}</p>
    </div>)}
    <p>To send feedback, open the verse on Quran.com and select the same translation. Choose More, then Translation Feedback. Quran.com requires a Quran ID.</p>
    <a className="qr-primary" href={url} target="_blank" rel="noopener noreferrer">Open {key} on Quran.com</a>
  </div>;
  if (kind==="embed") {
    const escape = value=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    const translations = v.translations.map(t=>'<p dir="auto">'+escape(plain(t.text))+'<br>— '+escape(credit(editions,t.resource_id))+'</p>').join("");
    const html = '<blockquote cite="'+url+'"><p lang="ar" dir="rtl" style="font-size:1.6em;line-height:2">'+escape(v.text_uthmani)+'</p>'+translations+'<a href="'+url+'">Quran '+key+'</a></blockquote>';
    return <div className="qr-scroll">
      <p>Copy the HTML to include this verse, translation credits and source link on a website.</p>
      <div className="qr-embed"><div dir="rtl" className="qr-quote">{v.text_uthmani}</div>
        {v.translations.map(t=><p key={t.resource_id} dir="auto">{plain(t.text)} — {credit(editions,t.resource_id)}</p>)}
        <a href={url} target="_blank" rel="noreferrer">Quran {key}</a>
      </div>
      <textarea aria-label="Verse HTML" readOnly rows={6} value={html} onFocus={e=>e.target.select()}/>
      <button className="qr-primary" onClick={async()=>{
        try {await navigator.clipboard.writeText(html);toast.success("HTML copied");}
        catch {toast.error("Select the HTML to copy it manually");}
      }}>Copy HTML</button>
    </div>;
  }
  if (kind==="words") return <div className="qr-scroll">
    <p>Quran Foundation · {v.words[0]?.translation?.language_name}</p>
    {v.words.filter(w=>w.char_type_name==="word").map(w=><button className="qr-vocab" key={w.id} disabled={!w.audio_url} onClick={()=>player.current.sample(w.audio_url)}>
      <Volume2/><span><b dir="auto">{plain(w.translation?.text) || "Meaning unavailable"}</b><small>{w.transliteration?.text}</small></span>
      <span className="qr-quote" lang="ar">{w.text_uthmani}</span>
    </button>)}
  </div>;
  if (kind==="highlight") return <MarkPanel {...{practice,chapter,n,close}}/>;
  if (kind==="playback") return <div className="qr-scroll qr-list">
    <PlaybackSpeed value={prefs.speed} change={speed=>save({...prefs,speed})}/>
    {link("Reciter & volume",()=>open("Audio",n))}
    <label className="flex items-center justify-between gap-2 py-3">Sleep timer
      <select className="rounded-lg bg-primary/5 p-2" value={panel.sleep==="end"?"end":panel.sleep?"active":""}
        onChange={e=>{const v=e.target.value; player.current?.setSleep(v==="end"?v:Number(v));close();}}>
        <option value="">Off</option>
        {typeof panel.sleep==="number" && <option value="active" disabled>Until {new Date(panel.sleep).toLocaleTimeString()}</option>}
        {[15,30,60].map(v=><option key={v} value={v}>{v} minutes</option>)}
        <option value="end">End of selection</option>
      </select>
    </label>
    {link("Manage repeat settings",()=>open("repeat",n,{plan:panel.plan}))}
    {!single && link("Play through end of surah",()=>{play(n);close();})}
    {!single && <Toggle label="Continue to the next surah" checked={prefs.autoNext} change={autoNext=>save({...prefs,autoNext})}/>}
    <Toggle label="Auto-scroll" checked={prefs.follow} change={follow=>save({...prefs,follow})}/>
    <Toggle label="Word tooltip during playback" checked={prefs.playTip} change={playTip=>save({...prefs,playTip})}/>
    {prefs.playTip && <button className="qr-tip-options" onClick={()=>open("Words",n)}>
      <span>Tooltip content<small>{prefs.noMeanings || (prefs.hoverLatin && !prefs.hoverMeaning)
        ? "Transliteration" : prefs.hoverLatin ? "Translation and transliteration" : "Translation"}</small></span>
      <ChevronRight/>
    </button>}
    {panel.url && <a href={panel.url} target="_blank" rel="noreferrer" download>Open {panel.single?"verse":"surah"} MP3 to download<Download/></a>}
  </div>;
  return null;
}

export default function ReaderPanels(props) {
  const { panel, close, chapter } = props;
  const { kind,n } = panel;
  const [leaving,exit]=useState(false);
  // Let Radix finish its exit animation before the reader drops the panel.
  const dismiss=()=>{if (!props.noteStore.saving) exit(true);};
  if (kind==="inspect") return <WordDialog key={n} {...props}/>;
  const settings = ["Arabic","Translation","Words","Audio"].includes(kind);
  const study=["tafsir","reflections","lessons","related","study","answers","hadith"].includes(kind);
  const sheet = study || kind==="info";
  const Body = kind==="share" ? ShareVerse : kind==="places" ? Places : kind==="compare" ? Compare : study ? StudyDialog : kind==="note" ? VerseNote : settings ? SettingsSidebar : ["info","footnote"].includes(kind) ? TafsirModal :
    kind==="navigate" ? Navigation : kind==="repeat" ? RepeatPanel : kind==="advanced" ? AdvancedCopy : VerseTools;
  const layout = kind==="places" ? "qr-centered qr-places-panel" : sheet ? "qr-centered qr-study-sheet "+(study?"qr-study-panel":"qr-info-panel") : kind==="compare" ? "qr-centered qr-study-panel" :
    kind==="footnote" ? "qr-centered qr-info-panel" :
    kind==="navigate" ? "qr-nav-panel" : settings ? "qr-settings-panel" : "";
  return <Root open={!leaving} onOpenChange={value=>{if (!value) dismiss();}}><Portal>
    <Overlay style={kind==="navigate"?{top:panel.top}:undefined} className={"qr-overlay"+(settings?" qr-settings-shade":sheet?" qr-study-dim":"")}/>
    <Content onOpenAutoFocus={sheet?event=>{
      event.preventDefault();
      event.target.focus({preventScroll:true});
    }:undefined} style={kind==="navigate"?{"--nav-top":panel.top+"px"}:undefined} onCloseAutoFocus={()=>{if(leaving)close();}} className={"qr qr-panel "+layout} aria-describedby={undefined}>
      {study ? <Title className="sr-only">{titles[kind]} · {chapter.number}:{n}</Title> : <div className="qr-flex qr-panel-head"><Title className={kind==="navigate"?"sr-only":undefined}>{kind==="places"?"Save Page "+props.verses[n-1].page_number:titles[kind]}{!settings && !["navigate","info","places","compare"].includes(kind) && " · "+chapter.number+":"+n}</Title>
        <Close aria-label="Close panel"><X/></Close>
      </div>}
      {panel.returnToPlan && <button className="qr-destination" onClick={()=>props.open("study",n)}>← Back to study plan</button>}
      <Body key={study?"study":kind+n} {...props} close={settings || kind==="places"?dismiss:close}/>
    </Content>
  </Portal></Root>;
}
