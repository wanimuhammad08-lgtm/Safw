import { useEffect, useState, useRef } from "react";
import { qurancom } from "../../lib/qurancom";
import { RotateCcw } from "lucide-react";
import { defaults, credit, languages, reciterName } from "./reader";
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

export function Toggle({ label, checked, change, disabled }) {
  return <label className="qr-toggle"><input type="checkbox" checked={checked} disabled={disabled} onChange={e=>change(e.target.checked)}/>{label}</label>;
}

function TranslationPreview({v,draft,editions}) {
  const [extra,set]=useState([]);
  const [pending,wait]=useState(false);
  const missing=draft.translations.filter(id=>!v.translations.some(t=>t.resource_id===id)).join(",");
  useEffect(()=>{
    if(!missing) return;
    const ac=new AbortController();
    wait(true);
    qurancom.verse(v.verse_key,missing.split(",").map(Number),ac.signal).then(row=>{
      if(!ac.signal.aborted)set(row.verse_key===v.verse_key?row.translations || []:[]);
    }).catch(()=>{if(!ac.signal.aborted)set([]);}).finally(()=>{if(!ac.signal.aborted)wait(false);});
    return ()=>ac.abort();
  },[missing,v.verse_key]);
  return <div inert style={{fontSize:draft.translationSize}}>
    {draft.translations.map(id=>{
      const t=[...v.translations,...extra].find(item=>item.resource_id===id);
      return <div key={id} className="qr-trans">
        {t?<Translation item={t} n={v.verse_number}/>:<small>{pending?"Loading preview…":"Preview unavailable"}</small>}
        <small className="qr-by">{credit(editions,id)}</small>
      </div>;
    })}
  </div>;
}

const tabs = { Arabic:"Arabic", Translation:"Translation", Words:"Words", Audio:"Audio" };
export default function SettingsSidebar({ panel, prefs, save, verses, editions, reciters, tafsirs, close }) {
  const [tab, setTab] = useState(panel.kind);
  const [draft, set] = useState(prefs);
  const [search, filter] = useState("");
  const [lang, setLang] = useState("");
  const preview = useRef();
  const v = verses[panel.n-1] || verses[0];
  const font = usePageFont(v.page_number,draft,preview);
  const change = key => value => set(prev=>({ ...prev,[key]:value }));
  const toggle = (key,label) => <Toggle label={label} checked={draft[key]} change={change(key)}/>;
  const range = (key,label,min,max,unit="px") => <Range {...{label,min,max,unit}} value={draft[key]} change={change(key)}/>;
  const choices = (key,label,options) => <><h3>{label}</h3><Choices choices={options} value={draft[key]} change={change(key)} label={label}/></>;
  const matches = str => str.toLowerCase().includes(search.trim().toLowerCase());
  const toggleId = (id,on) => change("translations")(on ? [...draft.translations,id] : draft.translations.filter(x=>x!==id));

  return <>
    <Choices label="Settings sections" choices={tabs} value={tab} change={key=>{setTab(key);filter("");}}/>
    <div className="qr-scroll">
      {tab !== "Audio" && <div ref={preview} className="qr-preview" aria-label={"Preview " + v.verse_key}>
        {tab==="Translation" ? <TranslationPreview {...{v,draft,editions}}/> :
          <div inert><Words verse={v} limit={5} prefs={draft} font={font}/></div>}
      </div>}
      {tab === "Arabic" && <>
        {choices("script","Script",{uthmani:"Uthmani",indopak:"IndoPak",tajweed:"Tajweed"})}
        {draft.script === "uthmani" && <label>Font style
          <select value={draft.font} onChange={e=>change("font")(e.target.value)}>
            <option value="v2">King Fahd Complex V2</option><option value="v1">King Fahd Complex V1</option>
            <option value="qpc">QPC Uthmani Hafs</option><option value="naskh">Noto Naskh Arabic</option><option value="amiri">Amiri Quran</option>
          </select>
        </label>}
        {draft.script === "tajweed" && <p className="qr-legend">
          <span className="rule ghunnah">Ghunnah</span> · <span className="rule qalaqah">Qalqalah</span> · <span className="rule ikhafa">Ikhfa</span> · <span className="rule idgham_ghunnah">Idgham</span> · <span className="rule madda_necessary">Madd</span>
        </p>}
        {range("size","Arabic size",20,60)}
        {toggle("mushafLines","Keep Mushaf line breaks in Arabic reading")}
        <p>Long lines wrap on smaller screens. Under-word labels use a flowing layout.</p>
        {draft.script === "uthmani" && /^v[12]$/.test(draft.font) && toggle("glyphCopy","Copy as glyphs for the selected page font")}
      </>}
      {tab === "Translation" && <>
        {range("translationSize","Translation size",13,32)}
        {choices("layout","Translation reading layout",{lines:"Line by line",text:"Text",justified:"Justified"})}
        <h3>Selected translations</h3>
        {draft.translations.map((id,i)=><div key={id} className="qr-flex qr-selected">
          <Toggle label={credit(editions,id)} checked disabled={draft.translations.length === 1} change={()=>toggleId(id,false)}/>
          {i>0 && <button onClick={()=>change("translations")([id,...draft.translations.filter(x=>x!==id)])}>Make first</button>}
        </div>)}
        <h3>Add translations</h3>
        <select aria-label="Translation language" value={lang} onChange={e=>setLang(e.target.value)}><option value="">All languages</option>
          {[...new Set(editions.map(t=>t.language_name))].sort().map(l=><option key={l}>{l}</option>)}
        </select>
        <input type="search" aria-label="Find a translation" placeholder="Search by translator or language" value={search} onChange={e=>filter(e.target.value)}/>
        {editions.filter(t=>!draft.translations.includes(t.id) && (!lang || lang === t.language_name) && matches([t.name,t.author_name,t.language_name].join(" ")))
          .map(t=><Toggle key={t.id} label={t.name + " · " + t.language_name} checked={false} change={()=>toggleId(t.id,true)}/>)}
        {!editions.length && <p role="status">Waiting for translation catalog…</p>}
      </>}
      {tab === "Words" && <>
        <label>Word by word language<select value={draft.language} onChange={e=>change("language")(e.target.value)}>
          {Object.entries(languages).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select></label>
        <p>Quran Foundation word meanings are independent of the verse translation. Language changes apply when you choose Done.</p>
        <small>Word translations · QuranWBW</small>
        <h3>On click or tap</h3>{toggle("pronounce","Recite word")}
        <h3>On hover, focus or tap</h3>{toggle("hoverMeaning","Translation")}{toggle("hoverLatin","Transliteration")}
        <h3>Below each word</h3>{toggle("meaning","Translation")}{toggle("latin","Transliteration")}
        {toggle("playTip","Show word tooltip during recitation")}
      </>}
      {tab === "Audio" && <>
        <h3>Playback</h3>
        {toggle("autoNext","Continue to the next surah")}
        {toggle("follow","Auto-scroll with recitation")}{toggle("playTip","Show word tooltip during recitation")}
        <label>Speed<select value={draft.speed} onChange={e=>change("speed")(+e.target.value)}>
          {[.5,.75,.9,1,1.1,1.25,1.5,1.75,2].map(s=><option key={s} value={s}>{s + "×"}</option>)}
        </select></label>
        <Range label="Volume" value={Math.round(draft.volume*100)} min={0} max={100} change={n=>change("volume")(n/100)} unit="%"/>
        <h3>After each verse · device voice</h3>
        {toggle("speakTranslation","Read the first translation")}{toggle("speakTafsir","Read tafsir")}
        {draft.speakTafsir && <select aria-label="Tafsir for narration" value={draft.tafsir} onChange={e=>change("tafsir")(+e.target.value)}>
          {tafsirs.map(t=><option key={t.id} value={t.id}>{t.name + " · " + t.language_name}</option>)}
        </select>}
        <h3>Reciter</h3>
        <input type="search" placeholder="Search reciters" aria-label="Search reciters" value={search} onChange={e=>filter(e.target.value)}/>
        {reciters.filter(r=>matches(reciterName(reciters,r.id))).map(r=><label key={r.id} className="qr-toggle">
          <input type="radio" name="reciter" checked={r.id === draft.reciter} onChange={()=>change("reciter")(r.id)}/>{reciterName(reciters,r.id)}
        </label>)}
        {!reciters.length && <p>Reciter catalog unavailable</p>}
      </>}
    </div>
    <div className="qr-flex qr-bottom"><button onClick={()=>{set(defaults);filter("");setLang("");}}><RotateCcw/>Reset all</button>
      <button className="qr-primary" onClick={()=>{save(draft);close();}}>Done</button>
    </div>
  </>;
}
