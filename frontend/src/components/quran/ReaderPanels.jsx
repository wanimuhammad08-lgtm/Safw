import { useState } from "react";
import { Root, Portal, Overlay, Content, Title, Close } from "@radix-ui/react-dialog";
import { X, ChevronRight, Download, Play, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { qurancom } from "../../lib/qurancom";
import { hizbRanges } from "../../lib/hizbRanges";
import { juzData } from "../../lib/juz";
import { credit, plain } from "./reader";
import SettingsSidebar, { Choices, Toggle } from "./SettingsSidebar";
import { AdvancedCopy, ShareVerse } from "./ShareVerse";
import { Places, Compare, QuranSearch } from "./ReaderLibrary";
import VerseStudy from "./VerseStudy";
import VerseNote from "./VerseNote";
import WordDialog from "./WordDialog";
import TafsirModal from "./TafsirModal";

const titles = { Arabic:"Reading settings", Translation:"Reading settings", Words:"Reading settings", Audio:"Reading settings",
  places:"Reading bookmarks", qiraat:"Qira’at", share:"Share verse", navigate:"Go to", repeat:"Repeat", info:"Surah information", tafsir:"Tafsir", footnote:"Translation footnote",
  playback:"Playback options", more:"Verse options", study:"Related content", lessons:"Lessons", reflections:"Reflections", answers:"Answers", hadith:"Hadith", related:"Related verses", words:"Word by word", note:"Private note", embed:"Embed verse",advanced:"Advanced copy", compare:"Pin & compare" };

function Navigation({ chapter, chapters, verses, go, panel, notes, saved, open, noteStore }) {
  const [tab, select] = useState(panel.tab || "Surah");
  const [term, set] = useState("");
  const [loading, busy] = useState(false);
  const current = verses[panel.n-1];
  async function page(n) {
    busy(true);
    try {
      const v = await qurancom.pageStart(n);
      go(...v.verse_key.split(":").map(Number));
    } catch {toast.error("Could not open this page");}
    finally {busy(false);}
  }
  const jump = n => go(chapter.number,n);
  const matches = str=>str.toLowerCase().includes(term.trim().toLowerCase());
  const count = tab === "Page" ? 604 : verses.length;
  const direct = Number(term);
  const keys = tab==="Saved" ? [...new Set([...Object.keys(notes),...saved])].filter(key=>{
    const chapterName = chapters[Number(key.split(":")[0])-1]?.englishName;
    return matches([key,chapterName,notes[key]].join(" "));
  }) : [];
  return <>
    <Choices label="Navigation" choices={{Surah:"Surah",Verse:"Verse",Juz:"Juz",Page:"Page",Hizb:"Hizb",Quran:"Quran",Saved:"Saved"}} value={tab} change={t=>{select(t);set("");}}/>
    <form id="qr-navigation" onSubmit={e=>e.preventDefault()}>
    <input type="search" aria-label={"Search " + tab} placeholder={tab==="Quran"?"Search all surahs or enter 2:255":tab==="Saved" ? "Search notes, surahs or bookmarks" : tab==="Hizb" ? "Hizb number or starting surah" : tab==="Verse" ? "Verse number, Arabic or translation" : "Search " + tab}
      value={term} onChange={e=>set(e.target.value)} onKeyDown={e=>{
        if (e.key === "Enter" && Number.isInteger(direct) && direct>=1) {
          if (tab==="Hizb" && direct<=60) go(...hizbRanges[direct-1].slice(0,2));
          if (tab==="Page" && direct<=604) page(direct);
          if (tab==="Verse" && direct<=count) jump(direct);
          if (tab==="Surah" && direct<=114) go(direct,1);
        }
      }}/>
    </form>
    {tab==="Quran" ? <QuranSearch {...{term,go,chapters}}/> : <div key={tab} className="qr-scroll qr-list">
      {tab==="Surah" && chapters.filter(c=>matches([c.number,c.englishName,c.name,c.englishNameTranslation].join(" "))).map(c=>
        <button key={c.number} aria-current={c.number===chapter.number} onClick={()=>go(c.number,1)}>{c.number}. {c.englishName}<span lang="ar">{c.name}</span></button>)}
      {tab==="Juz" && juzData.filter(j=>matches("Juz "+j.id)).map(j=>
        <button key={j.id} onClick={()=>go(j.surahs[0],j.ayah)}>Juz {j.id}<span>{chapters[j.surahs[0]-1]?.englishName} · {j.surahs[0]}:{j.ayah}</span></button>)}
      {tab==="Hizb" && hizbRanges.map(([s,a,end],i)=>{
        const number = i+1;
        const name = chapters[s-1]?.englishName;
        const part = "Juz "+Math.ceil(number/2)+" · "+(i%2 ? "second" : "first")+" half";
        if (!matches(direct ? String(number) : ["Hizb",number,part,name,s+":"+a,end].join(" "))) return null;
        return <button key={number} aria-current={current?.hizb_number===number} onClick={()=>go(s,a)}>
          <span>Hizb {number}<small className="block">{part}</small></span>
          <span className="text-right">{name}<small className="block">{s+":"+a+" – "+end}</small></span>
        </button>;
      })}
      {tab==="Page" && <p className="mb-3 text-sm">Mushaf pages · 1–604</p>}
      {tab==="Verse" && term && !direct ? verses.filter(v=>matches(v.text_uthmani+" "+v.translations.map(t=>plain(t.text)).join(" "))).map(v=>
        <button key={v.id} onClick={()=>jump(v.verse_number)}>{v.verse_key} · {plain(v.translations[0]?.text).slice(0,100)}</button>) :
        ["Page","Verse"].includes(tab) && <div className="qr-grid">{Array.from({length:count},(_,i)=>i+1).filter(n=>matches(String(n))).map(n=>
          <button key={n} aria-current={(tab==="Page" ? current?.page_number : panel.n)===n} disabled={loading} onClick={()=>tab==="Verse" ? jump(n) : page(n)}>{n}</button>)}</div>}
      {tab==="Saved" && <>
        {noteStore.loading && <p role="status">Loading notes…</p>}
        {noteStore.error && <button onClick={noteStore.retry}>Notes unavailable · Retry</button>}
        {!noteStore.loading && !noteStore.error && !keys.length && <p>{term?"No matches found.":"Your bookmarks and notes will appear here."}</p>}
        {keys.map(key=>{
          const [s,n]=key.split(":").map(Number);
          const noted=!!notes[key];
          return <button className="qr-saved-item" key={key} onClick={()=>{
            if (noted && chapter.number===s && verses[n-1]) open("note",n);
            else go(s,n,noted);
          }}>
            <span><b>{chapters[s-1]?.englishName} · {key}</b>
              <small dir="auto">{notes[key]?.slice(0,100) || "Bookmark"}</small></span><ChevronRight/>
          </button>;
        })}
      </>}
    </div>}
  </>;
}

function RepeatPanel({ panel, verses, play, close, single }) {
  const { n,plan } = panel;
  const [mode,setMode] = useState(plan && plan.to !== plan.from ? "range" : "single");
  const [from,setFrom] = useState(plan?.from || n);
  const [to,setTo] = useState(plan?.to || Math.min(n+1,verses.length));
  const [each,setEach] = useState(plan?.each || 1);
  const [times,setTimes] = useState(plan && (plan.times!==1 || plan.each!==1) ? plan.times : 3);
  const [delay,setDelay] = useState(plan?.delay || 0);
  const range = mode==="range";
  const choose = (label,value,set,values) => <label>{label}<select value={value} onChange={e=>set(+e.target.value)}>
    {values.map(i=><option key={i} value={i}>{i===0 && set===setTimes ? "Continuous" : i}</option>)}
  </select></label>;
  const nums = verses.map(v=>v.verse_number);
  return <>
    {!single && <Choices label="Repeat mode" value={mode} change={setMode} choices={{single:"Single verse",range:"Range"}}/>}
    <div className="qr-scroll">
      {!single && choose(range?"From":"Verse",from,i=>{setFrom(i);setTo(Math.max(i,to));},nums)}
      {range && choose("Through",to,setTo,nums.slice(from-1))}
      {choose(range?"Play range (times)":"Play verse (times)",times,setTimes,[1,2,3,4,5,7,10,15,20,30,50,100,0])}
      {range && choose("Play each verse (times)",each,setEach,[1,2,3,4,5,7,10,15,20])}
      {choose("Delay between verses (seconds)",delay,setDelay,[0,1,2,3,4,5,10,15,30])}
    </div>
    <button className="qr-primary" onClick={()=>{play(from,{from,to:range?to:from,each:range?each:1,times,delay});close();}}><Play/>Start playback</button>
  </>;
}

function VerseTools({ single, panel, open, prefs, save, verses, editions, chapter, player, play, close, bookmark, saved, copy }) {
  const { kind, n } = panel;
  const v = verses[n-1], key = v.verse_key;

  const url = "https://quran.com/" + chapter.number + "/" + n;
  const link = (name,action) => <button key={name} onClick={action}>{name}<ChevronRight/></button>;
  const menu = list=>list.map(id=>link(titles[id],()=>open(id,n)));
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
    <p>Quran Foundation · {v.words[0].translation?.language_name}</p>
    {v.words.filter(w=>w.char_type_name==="word").map(w=><button className="qr-vocab" key={w.id} disabled={!w.audio_url} onClick={()=>player.current.sample(w.audio_url)}>
      <Volume2/><span><b dir="auto">{plain(w.translation?.text) || "Meaning unavailable"}</b><small>{w.transliteration?.text}</small></span>
      <span className="qr-quote" lang="ar">{w.text_uthmani}</span>
    </button>)}
  </div>;
  if (kind==="playback") return <div className="qr-scroll qr-list">
    {link("Speed, reciter & volume",()=>open("Audio",n))}
    {link("Manage repeat settings",()=>open("repeat",n,{plan:panel.plan}))}
    {!single && link("Play through end of surah",()=>{play(n);close();})}
    {!single && <Toggle label="Continue to the next surah" checked={prefs.autoNext} change={autoNext=>save({...prefs,autoNext})}/>}
    <Toggle label="Auto-scroll" checked={prefs.follow} change={follow=>save({...prefs,follow})}/>
    <Toggle label="Word tooltip during playback" checked={prefs.playTip} change={playTip=>save({...prefs,playTip})}/>
    {panel.url && <a href={panel.url} target="_blank" rel="noreferrer" download>Open {panel.single?"verse":"surah"} MP3 to download<Download/></a>}
  </div>;
  return <div className="qr-scroll qr-list">
    {!single && link("Play this verse only",()=>{play(n,{to:n});close();})}
    {prefs.mode!=="verse" && <>
      {link("Play from here",()=>{play(n);close();})}
      {link(saved.has(key)?"Remove bookmark":"Bookmark",()=>{bookmark(v);close();})}
      {menu(["note","tafsir","study"])}
      {link("Copy verse",()=>copy([v]))}
      {menu(["share"])}
    </>}
    {menu(["compare","advanced","words","repeat"])}
    {link("Translations",()=>open("Translation",n))}
    {link("Audio settings",()=>open("Audio",n))}
  </div>;
}

export default function ReaderPanels(props) {
  const { panel, close, chapter } = props;
  const { kind,n } = panel;
  if (kind==="inspect") return <WordDialog key={n} {...props}/>;
  const settings = ["Arabic","Translation","Words","Audio"].includes(kind);
  const study=["reflections","lessons","related","study","answers","hadith","qiraat"].includes(kind);
  const Body = kind==="share" ? ShareVerse : kind==="places" ? Places : kind==="compare" ? Compare : study ? VerseStudy : kind==="note" ? VerseNote : settings ? SettingsSidebar : ["tafsir","info","footnote"].includes(kind) ? TafsirModal :
    kind==="navigate" ? Navigation : kind==="repeat" ? RepeatPanel : kind==="advanced" ? AdvancedCopy : VerseTools;
  return <Root open onOpenChange={value=>{if (!value && !props.noteStore.saving) close();}}><Portal>
    <Overlay className="qr-overlay"/>
    <Content className={study || kind==="compare"?"qr qr-panel qr-study-panel":"qr qr-panel"} aria-describedby={undefined}>
      <div className="qr-flex qr-panel-head"><Title>{titles[kind]}{!settings && !["navigate","info","places","compare"].includes(kind) && " · "+chapter.number+":"+n}</Title>
        <Close aria-label="Close panel"><X/></Close>
      </div>
      {panel.returnToPlan && <button className="qr-destination" onClick={()=>props.open("study",n)}>← Back to study plan</button>}
      <Body key={kind+n} {...props}/>
    </Content>
  </Portal></Root>;
}
