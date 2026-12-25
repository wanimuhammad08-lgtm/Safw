import { useEffect, useRef, useState } from "react";
import { Clipboard, Download, Share2, Code2, Link2 } from "lucide-react";
import { toast } from "sonner";
import { qurancom } from "../../lib/qurancom";
import { credit, plain } from "./reader";
import { Choices, Toggle } from "./SettingsSidebar";
import { formatVerse, loadFootnotes } from "./exportVerse";

export function AdvancedCopy({panel,verses,prefs,editions,chapter,close}) {
  const [from,start]=useState(panel.n), [to,end]=useState(panel.n);
  const [opts,set]=useState({script:prefs.script==="indopak"?"indopak":"uthmani",ids:prefs.translations,
    reference:true,link:false,footnotes:false,glyph:false});
  const [loading,busy]=useState(false), [manual,show]=useState("");
  const request=useRef();
  useEffect(()=>()=>request.current?.abort(),[]);
  const change=key=>value=>{show("");set(o=>({...o,[key]:value}));};
  const font=/^v[12]$/.test(prefs.font)?prefs.font:"v2";
  async function copy(){
    const ac=new AbortController();
    request.current=ac;
    busy(true);
    try {
      const items=verses.slice(from-1,to);
      const notes=opts.footnotes?await loadFootnotes(items,opts.ids,qurancom.footnote,ac.signal):{};
      if(ac.signal.aborted) return;
      const body=items.map(v=>formatVerse(v,{...opts,glyph:opts.glyph && font},chapter,editions,
        window.location.origin+"/quran/"+chapter.number+"#ayah="+v.verse_number,notes)).join("\n\n");
      try {await navigator.clipboard.writeText(body);toast.success("Copied");if(!ac.signal.aborted)close();}
      catch {show(body);toast.info("Select the text to copy it manually");}
    } catch {if(!ac.signal.aborted)toast.error("Could not load the full selection. Check editions and footnotes.");}
    finally {if(!ac.signal.aborted)busy(false);}
  }
  return <>
    <div className="qr-scroll">
      <fieldset disabled={loading}>
        <div className="qr-flex qr-range">
          <label>From<select value={from} onChange={e=>{start(+e.target.value);end(Math.max(to,+e.target.value));show("");}}>
            {verses.map(v=><option key={v.id}>{v.verse_number}</option>)}</select></label>
          <label>Through<select value={to} onChange={e=>{end(+e.target.value);show("");}}>
            {verses.slice(from-1).map(v=><option key={v.id}>{v.verse_number}</option>)}</select></label>
        </div>
        <h3>Arabic script</h3>
        <Choices label="Arabic script" choices={{uthmani:"Uthmani",indopak:"IndoPak","":"None"}} value={opts.script} change={change("script")}/>
        {opts.script==="uthmani" && <Toggle label={"Use page font glyphs · "+font.toUpperCase()} checked={opts.glyph} change={change("glyph")}/>}
        <h3>Translations with credits</h3>
        {prefs.translations.map(id=><Toggle key={id} label={credit(editions,id)} checked={opts.ids.includes(id)}
          change={on=>change("ids")(on?[...opts.ids,id]:opts.ids.filter(i=>i!==id))}/>)}
        <h3>Include</h3>
        <Toggle label="Translation footnotes" disabled={!opts.ids.length} checked={opts.footnotes} change={change("footnotes")}/>
        <Toggle label="Verse reference" checked={opts.reference} change={change("reference")}/>
        <Toggle label="Link to Safw" checked={opts.link} change={change("link")}/>
      </fieldset>
      {manual && <textarea readOnly rows={6} dir="auto" aria-label="Selection" onFocus={e=>e.target.select()} value={manual}/>}
    </div>
    <button className="qr-primary" disabled={loading || !(opts.script || opts.ids.length || opts.link || opts.reference)} onClick={copy}>
      <Clipboard/>{loading?"Preparing…":"Copy selection"}
    </button>
  </>;
}

export function ShareVerse({verses,chapter,panel,share,open,editions}) {
  const v=verses[panel.n-1];
  const [mode,select]=useState("context"), [theme,paint]=useState("jade");
  const [arabic,include]=useState(true),[id,choose]=useState(v.translations[0]?.resource_id || 0);
  const [loading,busy]=useState(false);
  const tr=v.translations.find(t=>t.resource_id===id);
  const url=window.location.origin+"/quran/"+chapter.number+(mode==="single"?"?verse=":"#ayah=")+panel.n;
  const label=chapter.englishName+" · "+v.verse_key;
  const encoded=encodeURIComponent(url);
  const card={arabic:arabic?v.text_uthmani:"",translation:plain(tr?.text),author:tr?credit(editions,id):"",label,theme};
  const [image,setImage]=useState(null);
  useEffect(()=>()=>{if(image) URL.revokeObjectURL(image);},[image]);
  async function prepare(){
    busy(true);
    try {
      const {verseImage}=await import("./verseImage");
      const png=await verseImage(card);
      setImage(URL.createObjectURL(png));
    } catch {toast.error("Unable to render the full image. Try one language at a time.");}
    finally {busy(false);}
  }
  return <div className="qr-scroll">
    <Choices label="Link opens" value={mode} change={select} choices={{single:"Verse only",context:"Verse in surah"}}/>
    <input type="text" aria-label="Share link" readOnly value={url} onFocus={e=>e.target.select()}/>
    <div className="qr-flex qr-wrap">
      <button className="qr-primary" onClick={async()=>{
        try {await navigator.clipboard.writeText(url);toast.success("Link copied");}
        catch {toast.info("Select the link above to copy");}
      }}><Link2/>Copy link</button>
      <button onClick={()=>share(v,url)}><Share2/>{navigator.share?"Share":"Copy with text"}</button>
      <button onClick={()=>open("embed",panel.n)}><Code2/>Embed</button>
    </div>
    <div className="qr-flex qr-wrap">
      <a href={"https://wa.me/?text="+encoded} rel="noreferrer" target="_blank">WhatsApp ↗</a>
      <a href={"https://twitter.com/intent/tweet?url="+encoded} rel="noreferrer" target="_blank">X ↗</a>
      <a href={"https://www.facebook.com/sharer/sharer.php?u="+encoded} rel="noreferrer" target="_blank">Facebook ↗</a>
    </div>
    {["localhost","127.0.0.1"].includes(window.location.hostname) && <small>Local links work on this computer. Use an image to share elsewhere.</small>}
    <h3>Verse image</h3>
    <fieldset disabled={loading}>
      <Choices label="Image palette" value={theme} change={t=>{paint(t);setImage(null);}} choices={{jade:"Jade",sand:"Sand",night:"Night"}}/>
      <Toggle label="Include Arabic" checked={arabic} change={v=>{include(v);setImage(null);}}/>
      <select aria-label="Image translation" value={id} onChange={e=>{choose(+e.target.value);setImage(null);}}>
        <option value={0}>No translation</option>
        {v.translations.map(t=><option key={t.resource_id} value={t.resource_id}>{credit(editions,t.resource_id)}</option>)}
      </select>
    </fieldset>
    {image ? <>
      <img src={image} alt={"Quran "+label} className="qr-card-image"/>
      <div className="qr-flex">
        <a className="qr-primary" href={image} download={"Safw-"+v.verse_key.replace(":","-")+".png"}><Download/>Save PNG</a>
        {navigator.clipboard?.write && window.ClipboardItem && <button onClick={async()=>{
          try {await navigator.clipboard.write([new ClipboardItem({"image/png":fetch(image).then(r=>r.blob())})]);toast.success("Image copied");}
          catch {toast.error("Image copy unavailable. Save the PNG instead.");}
        }}>Copy image</button>}
      </div>
    </> : <button className="qr-primary" onClick={prepare} disabled={loading || (!arabic && !tr)}>{loading?"Creating…":"Preview image"}</button>}
  </div>;
}
