import { useEffect, useState, useRef } from "react";
import { hasTranslation, translationItem } from "./translationGroups";
import { qurancom } from "../../lib/qurancom";
import { Minus, Plus, RotateCcw, ChevronRight, AudioLines, AlignLeft, AlignJustify, List } from "lucide-react";
import { defaults, highlights, credit, languages, reciterName, plain } from "./reader";
import { RuleLegend } from "./TajweedKey";
import useIndopak from "./useIndopak";
import { usePageFont, Words, Translation } from "./Words";

export function Choices({ choices, value, change, label }) {
  return <div role="group" aria-label={label} className="qr-choice">
    {Object.entries(choices).map(([key,name]) => <button key={key} aria-pressed={value === key} onClick={() => change(key)}>{name}</button>)}
  </div>;
}

function Range({ label, value, min, max, change, unit }) {
  return <label className="qr-control"><span>{label} <b>{value}{unit}</b></span>
    <input type="range" min={min} max={max} value={value} onChange={e=>change(+e.target.value)}/>
  </label>;
}

function TextSize({label,value,min,max,change}) {
  return <div className="qr-size" role="group" aria-label={label}>
    <span>{label}</span>
    <button type="button" aria-label={"Decrease "+label} disabled={value<=min} onClick={()=>change(value-1)}><Minus/></button>
    <output aria-live="polite">{value}</output>
    <button type="button" aria-label={"Increase "+label} disabled={value>=max} onClick={()=>change(value+1)}><Plus/></button>
  </div>;
}

export function Toggle({ label, checked, change, disabled }) {
  return <label className="qr-toggle"><input type="checkbox" checked={checked} disabled={disabled} onChange={e=>change(e.target.checked)}/>{label}</label>;
}

export function PlaybackSpeed({value,change}) {
  return <label className="qr-speed">Playback speed<select value={value} onChange={e=>change(+e.target.value)}>
    {[.5,.75,.9,1,1.1,1.25,1.5,1.75,2].map(s=><option key={s} value={s}>{s + "×"}</option>)}
  </select></label>;
}

const layouts=[
  ["lines","Line by line","Start each verse on a new line",List],
  ["text","Text","Read verses as flowing text",AlignLeft],
  ["justified","Justified","Align text evenly on both sides",AlignJustify]
];

// Keep the preview in the active passage. Only fetch previews for newly
// added editions. Missing entries never borrow a neighbouring verse.
function PreviewText({row,id}) {
  const [response,setResponse]=useState(null);
  const missing=!hasTranslation(row,id);
  const key=row.verse_key;
  useEffect(()=>{
    if(!missing) return;
    const ac=new AbortController();
    qurancom.verse(key,[id],ac.signal).then(extra=>{
      if(!ac.signal.aborted) setResponse(extra.verse_key===key?extra:false);
    }).catch(()=>{if(!ac.signal.aborted)setResponse(false);});
    return ()=>ac.abort();
  },[missing,key,id]);
  const source=missing?response:row;
  const item=source && translationItem(source,id);
  if(!item) return <small>{source===null?"Loading preview…":"Preview unavailable"}</small>;
  return <>
    {id===1014 && source.muyassar && <bdi className="qr-group-label">{source.muyassar.label} </bdi>}
    <Translation item={item} n={row.verse_number} preview/>
  </>;
}

export function TranslationPreview({rows,draft,editions}) {
  return <div className="qr-sample-text" tabIndex={0} role="region" aria-label="Translation preview" style={{"--translation-size":draft.translationSize+"px"}}>
    {draft.translations.map(id=><div key={id} className={"qr-trans qr-reading "+draft.layout}>
      <div dir="auto">
        {rows.map((row,i)=>{
          if(id===1014 && i && row.muyassar && row.muyassar===rows[i-1].muyassar) return null;
          return <span key={row.verse_key} className="qr-passage">
            {rows.length>1 && !(id===1014 && row.muyassar) && <bdi>{row.verse_number}. </bdi>}
            <PreviewText row={row} id={id}/>{" "}
          </span>;
        })}
      </div>
      <small className="qr-by">{credit(editions,id)}</small>
    </div>)}
  </div>;
}

const tabs = { Arabic:"Arabic", Translation:"Translation", Words:"Word by Word", Audio:"Audio" };
export default function SettingsSidebar({ panel, prefs, save, verses, editions=[], reciters=[], tafsirs=[], close, last=verses.length }) {
  const [tab, setTab] = useState(panel.kind);
  const [draft, set] = useState(prefs);
  const [search, filter] = useState("");
  const [lang, setLang] = useState("");
  const preview = useRef();
  const selected=useRef();
  const start=Math.max(0,panel.n-1);
  const rows=verses.slice(start,Math.min(last,start+3));
  const [v] = useIndopak([verses[panel.n-1] || verses[0]],draft.script==="indopak" && tab!=="Audio");
  const font = usePageFont(tab==="Audio" ? 0 : v.page_number,draft,preview);
  const sample=v.words.find(w=>w.char_type_name==="word" && w.translation?.text);
  const label=sample && [draft.hoverMeaning && plain(sample.translation.text),
    draft.hoverLatin && sample.transliteration?.text].filter(Boolean).join(" · ");
  const scroll = useRef();
  const switchTab = key => { setTab(key); filter(""); scroll.current.scrollTop=0; };
  const change = key => value => set(prev=>({ ...prev,[key]:value,
    ...(value && ["meaning","hoverMeaning"].includes(key)?{noMeanings:false}:{}) }));
  const toggle = (key,label) => <Toggle label={label} checked={draft[key]} change={change(key)}/>;
  const size = (key,label,min,max) => <TextSize {...{label,min,max}} value={draft[key]} change={change(key)}/>;
  const choices = (key,label,options) => <><h3>{label}</h3><Choices choices={options} value={draft[key]} change={change(key)} label={label}/></>;
  const matches = str => str.toLowerCase().includes(search.trim().toLowerCase());
  const available=tab!=="Translation" ? [] : editions.filter(t=>!draft.translations.includes(t.id) && (!lang || lang===t.language_name) &&
    matches([t.name,t.author_name,t.language_name,t.id===1014?"Al-Muyasser Al-Muyassar":""].join(" ")));
  const toggleId = (id,on) => change("translations")(on ? [...draft.translations,id] : draft.translations.filter(x=>x!==id));

  return <>
    <Choices label="Settings sections" choices={tabs} value={tab} change={switchTab}/>
    <div className="qr-scroll" ref={scroll}>
      {tab !== "Audio" && <div ref={preview} className="qr-preview" data-section={tab} style={{"--sample-size":draft.size+"px","--sample-translation":draft.translationSize+"px"}} aria-label={"Preview " + v.verse_key}>
        <div className="qr-preview-title">Preview <span>{v.verse_key}{tab==="Translation" && rows.length>1 && "–"+rows.at(-1).verse_number}</span></div>
        {tab==="Translation" ? <TranslationPreview {...{rows,draft,editions}}/> :
          <>
            {label && <div className="qr-preview-word" dir="auto" style={{fontSize:draft.wordSize}}>{label}</div>}
            <div inert><Words verse={v} selected={sample?.position} limit={v.words.length>8?5:undefined} prefs={draft} font={font}/></div>
            {tab==="Arabic" && <TranslationPreview rows={[v]} {...{draft,editions}}/>}</>}
      </div>}
      {tab === "Arabic" && <>
        {choices("script","Script",{uthmani:"Uthmani",indopak:"IndoPak",tajweed:"Tajweed"})}
        {size("size","Arabic size",20,60)}
        <fieldset className="qr-colors">
          <legend>Word highlight color</legend>
          <div>{Object.entries(highlights).map(([id,name])=>
            <button type="button" key={id} data-highlight={id} aria-pressed={draft.highlight===id}
              onClick={()=>change("highlight")(id)}><i aria-hidden="true"/>{name}</button>)}</div>
          <p>Applies to hover, word selection and recitation.</p>
        </fieldset>
        {draft.script === "uthmani" && <label>Font style
          <select value={draft.font} onChange={e=>change("font")(e.target.value)}>
            <option value="v2">King Fahd Complex V2</option><option value="v1">King Fahd Complex V1</option>
            <option value="qpc">QPC Uthmani Hafs</option><option value="naskh">Noto Naskh Arabic</option><option value="amiri">Amiri Quran</option>
          </select>
        </label>}
        {draft.script === "tajweed" && <>
          {toggle("showRules","Show Tajweed rules while reading")}
          <RuleLegend/>
        </>}
        {toggle("mushafLines","Match Mushaf lines")}
        <p>Uthmani and Tajweed use printed lines at sizes up to 32. Larger sizes and word labels wrap to fit.</p>
        {(draft.script === "tajweed" || (draft.script === "uthmani" && /^v[12]$/.test(draft.font))) && toggle("glyphCopy","Copy as glyphs for the selected page font")}
        <button className="qr-voice" onClick={()=>switchTab("Audio")}>
          <AudioLines/><span><small>Selected reciter</small>{reciterName(reciters,draft.reciter)}</span><ChevronRight/>
        </button>
      </>}
      {tab === "Translation" && <>
        <button className="qr-voice" onClick={()=>{
          selected.current?.focus({preventScroll:true});
          selected.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
        }}>
          <span><small>Selected translations</small>{draft.translations.map(id=>credit(editions,id)).join(" · ")}</span><ChevronRight/>
        </button>
        {size("translationSize","Translation size",13,32)}
        <fieldset className="qr-layouts"><legend>Translation layout</legend>
          {layouts.map(([id,name,description,Icon])=><label key={id}>
            <Icon/><span>{name}<small>{description}</small></span>
            <input type="radio" name="translation-layout" checked={draft.layout===id} onChange={()=>change("layout")(id)}/>
          </label>)}
        </fieldset>
        <h3 tabIndex={-1} ref={selected}>Manage translations</h3>
        {draft.translations.map((id,i)=><div key={id} className="qr-flex qr-selected">
          <Toggle label={credit(editions,id)} checked disabled={draft.translations.length === 1} change={()=>toggleId(id,false)}/>
          {i>0 && <button onClick={()=>change("translations")([id,...draft.translations.filter(x=>x!==id)])}>Make first</button>}
        </div>)}
        <h3>Add translations</h3>
        <select aria-label="Translation language" value={lang} onChange={e=>setLang(e.target.value)}><option value="">All languages</option>
          {[...new Set(editions.map(t=>t.language_name))].sort().map(l=><option key={l}>{l}</option>)}
        </select>
        <input type="search" aria-label="Find a translation" placeholder="Search by translator or language" value={search} onChange={e=>filter(e.target.value)}/>
        {!!editions.length && !available.length && <p role="status">No other matching translations.</p>}
        {available.map(t=><Toggle key={t.id} label={t.id===831?t.name:t.name + " · " + t.language_name} checked={false} change={()=>toggleId(t.id,true)}/>)}
        {!editions.length && <p role="status">Waiting for translation catalog…</p>}
      </>}
      {tab === "Words" && <>
        {size("wordSize","Word size",10,26)}
        <label>Word by word language<select value={draft.noMeanings?"none":draft.language} onChange={e=>{
          const language=e.target.value;
          set(prev=>language==="none"?{...prev,noMeanings:true,meaning:false,hoverMeaning:false}:
            {...prev,language,noMeanings:false,hoverMeaning:prev.noMeanings || prev.hoverMeaning});
        }}>
          <option value="none">None</option>
          {Object.entries(languages).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select></label>
        <p>Quran Foundation word meanings are independent of the verse translation. Language changes apply when you choose Done.</p>
        <small>Word translations · <a className="underline" href="https://quranwbw.com/" target="_blank" rel="noreferrer">QuranWBW</a></small>
        <h3>On click or tap</h3>{toggle("pronounce","Recite word")}
        <h3>On hover, focus or tap</h3>{toggle("hoverMeaning","Translation")}{toggle("hoverLatin","Transliteration")}
        <h3>Below each word</h3>{toggle("meaning","Translation")}{toggle("latin","Transliteration")}
        {toggle("playTip","Show word tooltip during recitation")}
      </>}
      {tab === "Audio" && <>
        <h3>Reciter</h3>
        <input type="search" placeholder="Search reciters" aria-label="Search reciters" value={search} onChange={e=>filter(e.target.value)}/>
        <div className="qr-reciter-list">{reciters.filter(r=>matches(reciterName(reciters,r.id))).map(r=><label key={r.id} className="qr-toggle">
          <input type="radio" name="reciter" checked={r.id === draft.reciter} onChange={()=>change("reciter")(r.id)}/>{reciterName(reciters,r.id)}
        </label>)}</div>
        {reciters.length>0 && !reciters.some(r=>matches(reciterName(reciters,r.id))) && <p role="status">No matching reciters.</p>}
        {!reciters.length && <p>Reciter catalog unavailable</p>}
        <h3>Playback</h3>
        {toggle("autoNext","Continue to the next surah")}
        {toggle("follow","Auto-scroll with recitation")}{toggle("playTip","Show word tooltip during recitation")}
        {draft.playTip && <p>Some recordings time several words together. Safw highlights them as a phrase. Where timing is unavailable, only the verse is highlighted.</p>}
        <PlaybackSpeed value={draft.speed} change={change("speed")}/>
        <Range label="Volume" value={Math.round(draft.volume*100)} min={0} max={100} change={n=>change("volume")(n/100)} unit="%"/>
        <small>Verse timings from <a className="underline" href="https://api-docs.quran.foundation/docs/api/field-reference/" target="_blank" rel="noreferrer">Quran Foundation</a>, adapted from quran-align © 2016 Collin Fair · <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></small>
        <h3>After each verse · device voice</h3>
        {toggle("speakTranslation","Read the first translation")}{toggle("speakTafsir","Read tafsir")}
        {draft.speakTafsir && <select aria-label="Tafsir for narration" value={draft.tafsir} onChange={e=>change("tafsir")(+e.target.value)}>
          {tafsirs.map(t=><option key={t.id} value={t.id}>{t.name + " · " + t.language_name}</option>)}
        </select>}
      </>}
    </div>
    <div className="qr-flex qr-bottom"><button onClick={()=>{set(defaults);filter("");setLang("");}}><RotateCcw/>Reset all</button>
      <button className="qr-primary" onClick={()=>{save(draft);close();}}>Done</button>
    </div>
  </>;
}
