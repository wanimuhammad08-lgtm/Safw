import { Link } from "react-router-dom";
import { memo, useEffect, useRef, useState } from "react";
import { Library, Network, MessageCircleQuestion, Bookmark, Play, Pause, Share2, Copy, PenLine, MoreHorizontal, BookOpen, Layers, GraduationCap, MessagesSquare } from "lucide-react";
import ScrollActions from "./ScrollActions";
import { Words, usePageFont, Translation } from "./Words";
import { credit, plain } from "./reader";

function Row({ v, saved, noted, active, font, prefs, editions, single }) {
  const key = v.verse_key;
  return <article className="qr-row qr-anchor" data-ayah-row={v.verse_number}>
    <div className="qr-flex qr-actions">
      {single ? <span className="qr-number">{key}</span> : <Link to={"?verse="+v.verse_number} title="Read this verse alone" className="qr-number">{key}</Link>}
      <button data-action="play" aria-label={(active ? "Pause " : "Play ") + key}>{active ? <Pause/> : <Play/>}</button>
      <button data-action="bookmark" aria-label={"Bookmark " + key} aria-pressed={saved}><Bookmark fill={saved ? "currentColor" : "none"}/></button>
      <div className="grow"/>
      <button data-action="copy" aria-label={"Copy " + key}><Copy/></button>
      <button data-action="share" aria-label={"Share " + key}><Share2/></button>
      <button data-action="note" aria-label={"Note for " + key} aria-pressed={noted}><PenLine/></button>
      <button data-action="more" aria-label={"More options " + key}><MoreHorizontal/></button>
    </div>
    <Words verse={v} prefs={prefs} font={font}/>
    {v.translations.map(t => <div key={t.resource_id} className="qr-trans">
      <Translation item={t} n={v.verse_number}/>
      <div className="qr-by">{credit(editions,t.resource_id)}</div>
    </div>)}
    <ScrollActions label={"Study "+key}>
      <button data-action="tafsir"><BookOpen/>Tafsir</button>
      <button data-action="lessons"><GraduationCap/>Lessons</button>
      <button data-action="reflections"><MessagesSquare/>Reflections</button>
      <button data-action="answers"><MessageCircleQuestion/>Answers</button>
      <button data-action="hadith"><Library/>Hadith</button>
      <button data-action="related"><Network/>Related verses</button>
      <button data-action="study"><Layers/>Related content</button>
    </ScrollActions>
  </article>;
}

const VerseRow = memo(Row);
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
export default memo(function VersePage({ list, prefs, editions, saved, notes, active, eager,single }) {
  const container = useRef();
  const page = list[0].page_number;
  const font = usePageFont(page,prefs,container);
  const visible = useNearby(container);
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
    {prefs.mode === "verse" ? list.map(v => <VerseRow single={single} key={v.id} v={v} prefs={prefs} font={font} editions={editions}
      saved={saved.has(v.verse_key)} noted={!!notes[v.verse_key]} active={active === v.verse_number}/>) :
    prefs.mode === "arabic" ? <div dir="rtl" className={"qr-mushaf " + (page < 3 || (prefs.mushafLines && !prefs.meaning && !prefs.latin) ? "opening" : "")}>
      {list.map((v,i) => <span key={v.id} className="qr-anchor" data-ayah-row={v.verse_number}><Words inline previousLine={list[i-1]?.words.at(-1)?.line_number} verse={v} prefs={prefs} font={font}/>{" "}</span>)}
    </div> :
    prefs.translations.map((id,i) => <div className={"qr-reading " + prefs.layout} key={id}>
      <h3>{credit(editions,id)}</h3>
      <div dir="auto">{list.map(v => {
        const t = v.translations.find(x => x.resource_id === id);
        return <span key={v.id} className={i===0?"qr-passage qr-anchor":"qr-passage"} data-ayah-row={i === 0 ? v.verse_number : undefined} data-n={v.verse_number}>
          <button data-action="more" className="qr-number">{v.verse_number}</button>{" "}
          {t ? <Translation item={t} n={v.verse_number}/> : <small>Translation unavailable</small>}{" "}
        </span>;
      })}</div>
    </div>)}
    {prefs.mode !== "verse" && <div className="qr-folio">Page {page}</div>}
  </section>;
});
