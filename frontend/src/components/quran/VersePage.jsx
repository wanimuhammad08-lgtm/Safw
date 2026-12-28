import { Root, Trigger, Portal, Content, Item, CheckboxItem, ItemIndicator, Label } from "@radix-ui/react-dropdown-menu";
import { Link } from "react-router-dom";
import { memo, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Code2, Languages, Pin, Repeat, Settings, MessageSquareText, AudioLines, Book, Network, Lightbulb, Bookmark, Play, Pause, Share2, Copy, PenLine, MoreHorizontal, BookOpen, Layers, GraduationCap, MessagesSquare } from "lucide-react";
import { toast } from "sonner";
import { formatVerse } from "./exportVerse";
import useIndopak from "./useIndopak";
import Mushaf from "./Mushaf";
import ScrollActions from "./ScrollActions";
import { Words, usePageFont, Translation } from "./Words";
import { hasTranslation } from "./translationGroups";
import { credit, plain } from "./reader";

const options = [
  ["compare","Pin & compare",Pin], ["advanced","Advanced copy",Copy],
  ["words","Word by word",BookOpen], ["repeat","Repeat verse",Repeat],
  ["Translation","Translations",Languages], ["feedback","Translation feedback",MessageSquareText],
  ["embed","Embed verse",Code2],
  ["Audio","Audio settings",AudioLines], ["Arabic","Reading settings",Settings],
];

// Keep the verse identity on the portalled buttons. Clicks from the menu
// still bubble through the row's React tree to the reader action handler.
function VerseMenu({verseKey}) {
  const [surah,n]=verseKey.split(":");
  return <Root>
    <Trigger aria-label={"More options "+verseKey}><MoreHorizontal/></Trigger>
    <Portal>
      <Content className="qr qr-verse-menu" aria-label={"Verse options "+verseKey} sideOffset={5}
        align="end" collisionPadding={{top:54,right:12,bottom:76,left:12}}>
        <Item asChild><button data-action="playOnly" data-chapter={surah} data-n={n}><Play/>Play this verse only</button></Item>
        {options.map(([id,label,Icon])=><Item key={id} asChild>
          <button data-action={id} data-chapter={surah} data-n={n}><Icon/>{label}</button>
        </Item>)}
      </Content>
    </Portal>
  </Root>;
}

// One-off copy choices stay local to the menu and do not change reading
// preferences. Multi-edition selections always retain each author's credit.
function CopyOptions({v,prefs,editions,chapterName}) {
  const [options,set]=useState({arabic:true,translation:true,reference:true,translator:true,link:false,glyph:prefs.glyphCopy});
  const ids=v.translations.map(t=>t.resource_id);
  const [surah,n]=v.verse_key.split(":");
  const font=prefs.script==="tajweed"?"v2":prefs.font;
  const glyphs=prefs.script!=="indopak" && /^v[12]$/.test(font) && v.words.every(w=>w["code_"+font]);
  const include=options.translation && ids.length>0;
  const choice=(key,title,disabled=false)=><CheckboxItem checked={!!options[key]} disabled={disabled}
    onSelect={e=>e.preventDefault()} onCheckedChange={on=>set(old=>({...old,[key]:on}))}>
    <span><ItemIndicator><Check/></ItemIndicator></span>{title}
  </CheckboxItem>;
  async function copy(){
    try {
      const text=formatVerse(v,{
        ...options,ids:include?ids:[],glyph:glyphs && options.glyph && font,
        script:options.arabic?(prefs.script==="indopak"?"indopak":"uthmani"):""
      },{englishName:chapterName || "Surah "+surah},editions,window.location.origin+"/quran/"+surah+"#ayah="+n);
      if(!text) return;
      await navigator.clipboard.writeText(text);
      toast.success("Copied");
    } catch {toast.error("Unable to copy selection. Try Advanced copy.");}
  }
  return <Root>
    <Trigger className="qr-copy-toggle" aria-label={"Copy options "+v.verse_key} title="Copy options"><ChevronDown/></Trigger>
    <Portal>
      <Content className="qr qr-verse-menu qr-copy-menu" aria-label="Copy options" sideOffset={6} align="end" collisionPadding={12}>
        <Label>Copy options · {v.verse_key}</Label>
        {choice("arabic","Arabic")}
        {ids.length ? choice("translation","Translation") : <small>No standalone translation</small>}
        {choice("reference","Surah name and reference")}
        {ids.length===1 && !(ids[0]===1014 && v.muyassar) && choice("translator","Translator name",!include)}
        {choice("link","Verse URL")}
        {glyphs && choice("glyph","Copy verse as glyphs",!options.arabic)}
        <Item className="qr-primary" disabled={!(options.arabic || include || options.reference || options.link)} onSelect={copy}>
          <Copy/>Copy
        </Item>
      </Content>
    </Portal>
  </Root>;
}

function SharedPassage({group,n,expanded,author}) {
  const [shown,toggle]=useState(!!expanded);
  return <span className="qr-shared">
    <button aria-expanded={shown} onClick={()=>toggle(!shown)}>
      {shown?"Hide":"Read"} <bdi>{author}</bdi> · {group.label}
    </button>
    {shown && <Translation item={group.item} n={n}/>}
  </span>;
}

function MissingEntry({id,v,editions,inStudy}) {
  return <span className="qr-missing">
    <bdi>{credit(editions,id)}</bdi> · No translation available for {v.verse_key}.{" "}
    <button data-action="Translation" data-n={v.verse_number}>Choose translation</button>
    {!inStudy && id===156 && v.verse_key==="37:110" &&
      <button data-action="tafsir" data-edition="157" data-n={v.verse_number}>Open Fi Zilal al-Quran tafsir (Urdu)</button>}
  </span>;
}

function Row({ chapterName, v, selected, saved, noted, active, font, prefs, editions, single, inStudy=false, unavailable=[] }) {
  const key = v.verse_key;
  return <article className="qr-row qr-anchor" data-ayah-row={v.verse_number}>
    <div className="qr-flex qr-actions">
      {single ? <span className="qr-number">{key}</span> : <Link to={"/quran/"+key.split(":")[0]+"?verse="+v.verse_number} title="Read this verse alone" className="qr-number">{key}</Link>}
      <button data-action="play" aria-label={(active ? "Pause " : "Play ") + key}>{active ? <Pause/> : <Play/>}</button>
      <button data-action="bookmark" aria-label={"Bookmark " + key} aria-pressed={saved}><Bookmark fill={saved ? "currentColor" : "none"}/></button>
      <div className="grow"/>
      <CopyOptions {...{v,prefs,editions,chapterName}}/>
      <button data-action="copy" aria-label={"Copy " + key}><Copy/></button>
      <button data-action="share" aria-label={"Share " + key}><Share2/></button>
      <button data-action="note" aria-label={"Note for " + key} aria-pressed={noted}><PenLine/></button>
      <VerseMenu verseKey={key}/>
    </div>
    <Words verse={v} prefs={prefs} font={font} selected={selected}/>
    {(prefs.translations || []).map(id=>{
      const t=v.translations.find(item=>item.resource_id===id);
      const group=id===1014 && v.muyassar;
      const author=credit(editions,id);
      if(!t && !group && unavailable.includes(id)) return null;
      return <div key={id} className="qr-trans" title={inStudy?author:undefined}>
        {t ? <>
          <Translation item={t} n={v.verse_number}/>
          {(!inStudy || v.translations.length>1 || group) && <div className="qr-by"><bdi>{author}</bdi>{group && " · "+group.label}</div>}
        </> : group ? <SharedPassage group={group} author={author} n={v.verse_number} expanded={single || inStudy}/> :
          <MissingEntry {...{id,v,editions,inStudy}}/>}
      </div>;
    })}
    {!inStudy && <ScrollActions label={"Study "+key}>
      <button data-action="tafsir"><BookOpen/>Tafsir</button>
      <button data-action="lessons"><GraduationCap/>Lessons</button>
      <button data-action="reflections"><MessagesSquare/>Reflections</button>
      <button data-action="answers"><Lightbulb/>Answers</button>
      <button data-action="hadith"><Book/>Hadith</button>
      <button data-action="related"><Network/>Related verses</button>
      <button data-action="study"><Layers/>Related content</button>
    </ScrollActions>}
  </article>;
}

export const VerseRow = memo(Row);
// Mount interactive controls near the viewport. The distant pages retain
// searchable text and verse anchors, so jumping never needs a scroll estimate.
function useNearby(container) {
  const [visible, set] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry])=>{
      if (entry.isIntersecting) {
        observer.disconnect();
        set(true);
      }
    },{rootMargin:"1100px"});
    observer.observe(container.current);
    return ()=>observer.disconnect();
  },[container]);
  return visible;
}
export default memo(function VersePage({ chapterName, list:source, prefs, editions, saved, notes, active, eager,single,showFolio=true }) {
  // A whole page without an edition gets one notice instead of a warning
  // under every ayah. Keep every Arabic anchor navigable in reading mode.
  const unavailable=single || source.length<2 ? [] : prefs.translations.filter(id=>source.every(v=>!hasTranslation(v,id)));
  const container = useRef();
  const page = source[0].page_number;
  const font = usePageFont(page,prefs,container);
  const visible = useNearby(container);
  const list = useIndopak(source, (visible || eager) && prefs.script==="indopak" && prefs.mode!=="translation");
  if (!visible && !eager && prefs.mode !== "translation") {
    const arabic = prefs.mode === "arabic";
    return <section ref={container} className={arabic ? "qr-mushaf" : "qr-page"} dir={arabic?"rtl":undefined}>
      {list.map(v=><span key={v.id} data-ayah-row={v.verse_number} className={arabic?"qr-anchor":"qr-anchor qr-compact block"}>
        <span className={arabic?"qr-words flow":"qr-words"} dir="rtl" lang="ar" style={{"--qr-size":prefs.size+"px"}}>
          {prefs.script==="indopak"?v.text_indopak:v.text_uthmani}{" "}
        </span>
        {!arabic && v.translations.map(t=><span key={t.resource_id} dir="auto" className="qr-translation block">{plain(t.text)}</span>)}
      </span>)}
    </section>;
  }
  return <section ref={container} className={"qr-page " + prefs.mode}>
    {prefs.mode === "verse" ? list.map(v => <VerseRow chapterName={chapterName} unavailable={unavailable} single={single} key={v.id} v={v} prefs={prefs} font={font} editions={editions}
      saved={saved.has(v.verse_key)} noted={!!notes[v.verse_key]} active={active === v.verse_number}/>) :
    prefs.mode === "arabic" ? <Mushaf {...{list, prefs, font, page, single, active}}/> :
    prefs.translations.map((id,i) => <div className={"qr-reading " + prefs.layout} key={id}>
      <h3>{credit(editions,id)}</h3>
      {unavailable.includes(id) &&
        <div className="qr-version">Translation unavailable for {list[0].verse_key}–{list.at(-1).verse_number}.</div>}
      <div dir="auto">{list.map(v => {
        const t = v.translations.find(x => x.resource_id === id);
        return <span key={v.id} className={i===0?"qr-passage qr-anchor":"qr-passage"} data-ayah-row={i === 0 ? v.verse_number : undefined} data-n={v.verse_number}>
          <button data-action="inspect" data-n={v.verse_number} aria-label={"Study "+v.verse_key} className="qr-number">{v.verse_number}</button>{" "}
          {t ? <>{id===1014 && v.muyassar && <small className="qr-by">{v.muyassar.label}</small>}<Translation item={t} n={v.verse_number}/></> :
            id===1014 && v.muyassar ? <SharedPassage group={v.muyassar} author={credit(editions,id)} n={v.verse_number} expanded={single}/> :
            unavailable.includes(id) ? <span dir="rtl" lang="ar" className="qr-words" style={{"--qr-size":prefs.size+"px"}}>{prefs.script==="indopak"?v.text_indopak:v.text_uthmani}</span> :
            <MissingEntry {...{id,v,editions}}/>}{" "}
        </span>;
      })}</div>
    </div>)}
    {showFolio && prefs.mode !== "verse" && <div className="qr-folio" aria-label={"Page "+page}>{page}</div>}
  </section>;
});
