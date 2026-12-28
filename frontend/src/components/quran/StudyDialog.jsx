import { useRef, useState, useLayoutEffect } from "react";
import { Close } from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X, Pin, Share2 } from "lucide-react";
import { toast } from "sonner";
import VerseStudy, { studyTabs } from "./VerseStudy";
import ScrollActions from "./ScrollActions";
import TafsirModal, { Editions, TextControls } from "./TafsirModal";
import { VerseRow } from "./VersePage";
import { usePageFont, WordTip } from "./Words";
import useIndopak from "./useIndopak";

export default function StudyDialog(props) {
  const {panel,chapter,chapters,verses,prefs,open,pinned,pin,studySurah}=props;
  const {kind,n}=panel;
  const [linked,setLinked]=useState(panel.linkedEdition);
  const tafsir=linked || prefs.tafsir;
  const [sizing,setSizing]=useState(false);
  const [size,resize]=useState(prefs.translationSize);
  const v=verses[n-1], key=v.verse_key;
  const kept=pinned.includes(key);
  const move=next=>open(kind,next);
  const scroll=useRef(null);
  const verse=useRef(null);
  const openRef=useRef(open);
  useLayoutEffect(()=>{openRef.current=open;},[open]);
  const font=usePageFont(v.page_number,prefs,verse);
  const [row]=useIndopak([v],prefs.script==="indopak");

  // Land on the translation, retaining the complete interactive verse above.
  // Let a late page font adjust the landing only until the reader takes over.
  useLayoutEffect(()=>{
    const box=scroll.current, content=verse.current;
    const translation=content.querySelector(".qr-trans");
    const align=()=>{
      if(translation) box.scrollTop+=translation.getBoundingClientRect().top-box.getBoundingClientRect().top-12;
    };
    const observer=new ResizeObserver(align);
    const stop=()=>observer.disconnect();
    const inspect=e=>openRef.current("inspect",n,{word:Number(e.detail.dataset.word)});
    const events=["wheel","touchstart","pointerdown","keydown"];
    events.forEach(event=>box.addEventListener(event,stop,{passive:true}));
    content.addEventListener("studyword",inspect);
    observer.observe(content);
    align();
    return ()=>{
      stop();
      events.forEach(event=>box.removeEventListener(event,stop));
      content.removeEventListener("studyword",inspect);
    };
  },[key,n]);
  function verseAction(event) {
    props.action(event);
    if(event.target.closest('[data-action="play"]')) props.close();
  }
  function switchSection(id) {
    if(kind===id) return;
    scroll.current.scrollTop=0;
    open(id,n);
  }
  async function shareResource() {
    const url=new URL("/quran/"+chapter.number,window.location.origin);
    url.hash="ayah="+n+"&study="+kind+(kind==="tafsir"?"&edition="+tafsir:"");
    try {
      if (navigator.share) await navigator.share({title:studyTabs[kind][0]+" · "+key,url:url.href});
      else {await navigator.clipboard.writeText(url.href);toast.success("Study link copied");}
    } catch(e) {if(e.name!=="AbortError")toast.error("Unable to share this link");}
  }
  return <>
    <div className="qr-study-head">
      <select aria-label="Select surah" value={chapter.number} onChange={e=>studySurah(+e.target.value)}>
        {(chapters.length?chapters:[chapter]).map(c=><option key={c.number} value={c.number}>{c.number}. {c.englishName}</option>)}
      </select>
      <select aria-label="Select verse" value={n} onChange={e=>move(+e.target.value)}>
        {verses.map(row=><option key={row.verse_number}>{row.verse_number}</option>)}
      </select>
      <button aria-label="Previous ayah" disabled={n<=1} onClick={()=>move(n-1)}><ChevronLeft/></button>
      <button aria-label="Next ayah" disabled={n>=verses.length} onClick={()=>move(n+1)}><ChevronRight/></button>
      <button aria-pressed={kept} aria-label={kept?"Unpin verse":"Pin verse"} disabled={!kept && pinned.length>=6}
        onClick={()=>pin(kept?pinned.filter(id=>id!==key):[...pinned,key])}><Pin fill={kept?"currentColor":"none"}/></button>
      <Close aria-label="Close panel"><X/></Close>
    </div>
    <div ref={scroll} className="qr-scroll qr-study-scroll" key={key} style={{"--study-size":size+"px"}}>
      <div ref={verse} className="qr-study-passage" onClick={verseAction}>
        <VerseRow chapterName={chapter.englishName} single inStudy v={row} prefs={prefs} font={font} editions={props.editions || []}
          saved={props.saved?.has(key)} noted={!!props.notes?.[key]} active={props.status?.playing && props.status.verse===n}/>
        <WordTip container={verse} prefs={prefs}/>
      </div>
      <div className="qr-resource-bar">
        <ScrollActions tabs label="Study resources">
          {Object.entries(studyTabs).map(([id,[label,Icon]])=><button key={id} aria-pressed={kind===id}
            onClick={()=>switchSection(id)}><Icon/>{label}</button>)}
        </ScrollActions>
      </div>
      <div className="qr-resource-tools qr-edition-tabs">
        <button aria-label="Share study link" onClick={shareResource}><Share2/></button>
        <button aria-expanded={sizing} aria-label="Adjust text size" onClick={()=>setSizing(!sizing)}>Aa</button>
        {kind==="tafsir" && <Editions tafsirs={props.tafsirs} prefs={{...prefs,tafsir}}
          save={next=>{setLinked(null);props.save(next);}}/>}
      </div>
      {sizing && <TextControls {...{size,resize}}/>}
      <div className="qr-resource-content" key={kind}>
        {kind==="tafsir"?<TafsirModal {...props} prefs={{...prefs,tafsir}} studySize={size} chooseTafsir={setLinked}/>:<VerseStudy {...props}/>}
      </div>
    </div>
  </>;
}
