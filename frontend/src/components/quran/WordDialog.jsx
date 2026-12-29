import { useEffect, useRef, useState } from "react";
import { Root, Portal, Overlay, Content, Title, Close } from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Pin, Volume2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { VerseRow } from "./VersePage";
import { usePageFont } from "./Words";
import { plain } from "./reader";
import useIndopak from "./useIndopak";

export default function WordDialog(props) {
  return <Root open onOpenChange={on=>{if(!on)props.close();}}><Portal>
    <Overlay className="qr-overlay"/>
    <WordStudy {...props}/>
  </Portal></Root>;
}

function WordStudy({panel,chapter,chapters,verses,prefs,go,open,close,player,
  status,saved,notes,action,editions,pin,pinned=[],studySurah,first=1,last=verses.length}) {
  const body = useRef();
  const [v] = useIndopak([verses[panel.n-1]],prefs.script==="indopak");
  const kept=pinned.includes(v.verse_key);
  const [position,select] = useState(panel.word);
  const words = v.words.filter(w=>w.char_type_name==="word");
  const index = words.findIndex(w=>w.position===position);
  const word = words[index];
  const font = usePageFont(v.page_number,prefs,body);
  function pick(w) {
    if (!w) return;
    select(w.position);
    if (prefs.pronounce && w.audio_url) player.current.sample(w.audio_url);
  }
  function verse(n) {
    open("inspect",n,position?{word:verses[n-1].words[0].position}:{});
  }
  useEffect(()=>{
    const el = body.current?.querySelector('[data-word="'+position+'"]');
    el?.scrollIntoView?.({block:"nearest"});
  },[position,v.verse_key,font]);
  function click(e) {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.dataset.word) return pick(words.find(w=>w.position===Number(button.dataset.word)));
    if (button.dataset.action==="inspect") return select(undefined);
    action(e);
    if (button.dataset.action==="play") close();
  }
  return <Content className="qr qr-inspect" aria-describedby={undefined} key={v.verse_key}>
      <Title className="sr-only">{word?"Word study":"Verse study"} · {v.verse_key}</Title>
      <div className="qr-inspect-head">
        <select aria-label="Select surah" value={chapter.number} onChange={e=>studySurah?studySurah(+e.target.value):go(+e.target.value,1)}>
          {(chapters.length?chapters:[chapter]).map(c=><option key={c.number} value={c.number}>{c.englishName}</option>)}
        </select>
        <select aria-label="Select verse" value={panel.n} onChange={e=>verse(Number(e.target.value))}>
          {verses.slice(first-1,last).map(row=><option key={row.verse_number}>{row.verse_number}</option>)}
        </select>
        <button aria-label="Previous ayah" disabled={panel.n<=first} onClick={()=>verse(panel.n-1)}><ChevronLeft/></button>
        <button aria-label="Next ayah" disabled={panel.n>=last} onClick={()=>verse(panel.n+1)}><ChevronRight/></button>
        {pin && <button aria-pressed={kept} aria-label={kept?"Unpin verse":"Pin verse"} disabled={!kept && pinned.length>=6}
          onClick={()=>pin(kept?pinned.filter(id=>id!==v.verse_key):[...pinned,v.verse_key])}><Pin fill={kept?"currentColor":"none"}/></button>}
        <Close aria-label={word?"Close word study":"Close verse study"}><X/></Close>
      </div>
      {word && <div className="qr-word-nav">
        <button aria-label="Previous word" disabled={index<1} onClick={()=>pick(words[index-1])}><ChevronLeft/></button>
        <div aria-live="polite">
          <span><b>Translation</b> · <span dir="auto">{plain(word.translation?.text) || "Unavailable"}</span>
            {word.transliteration?.text && <small>{word.transliteration.text}</small>}
            <Link className="underline text-xs" to={"/quran/learn?tab=dictionary&location="+v.verse_key+":"+position}>Dictionary →</Link>
            <Link className="underline text-xs ml-2" to={"/quran/study?ref="+v.verse_key}>Scholar Desk →</Link>
          </span>
          {word.audio_url && <button aria-label="Listen to word" onClick={()=>player.current.sample(word.audio_url)}><Volume2/></button>}
        </div>
        <button aria-label="Next word" disabled={index===words.length-1} onClick={()=>pick(words[index+1])}><ChevronRight/></button>
      </div>}
      <div ref={body} className="qr-inspect-body" onClick={click} style={{"--translation-size":prefs.translationSize+"px"}}>
        <VerseRow {...{v,editions,prefs,font}} selected={position} single active={status.playing && status.verse===panel.n}
          noted={!!notes[v.verse_key]} saved={saved.has(v.verse_key)}/>
      </div>
    </Content>;
}
