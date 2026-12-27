import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { BookOpen, List, BookMarked, Pin, ArrowLeft, ArrowRight, ChevronDown, Info, Languages, Loader2, Pause, Play, Settings2, Search, NotebookPen } from "lucide-react";
import { toast } from "sonner";
import { quran } from "../lib/api";
import { qurancom } from "../lib/qurancom";
import { useBookmarks } from "../lib/bookmarks";
import { trackEvent } from "../lib/analytics";
import { attachMeanings, extendedLanguages, credit, formatVerses, plain, preferences, prefKey } from "../components/quran/reader";
import { TajweedKey } from "../components/quran/TajweedKey";
import { WordTip } from "../components/quran/Words";
import VersePage from "../components/quran/VersePage";
import { useVerseNotes } from "../components/quran/useVerseNotes";
import Player from "../components/quran/Player";
import "../components/quran/reader.css";

const ReaderRail = lazy(()=>import("../components/quran/ReaderRail"));
const ReaderPanels = lazy(()=>import("../components/quran/ReaderPanels"));

const empty = [];
const modes = {verse:"Verse by Verse",arabic:"Arabic",translation:"Translation"};
const path = (number,n)=>"/quran/"+number+"#ayah="+n;

function useChapter(number, prefs) {
  const [chapter, setChapter] = useState(null);
  const [verses, setVerses] = useState(empty);
  const [error, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [busy, loading] = useState(true);
  const ids = prefs.translations.join(",");
  const lang = prefs.language;
  useEffect(()=>{
    const ac = new AbortController();
    loading(true);
    fail(false);
    Promise.all([qurancom.chapter(number),qurancom.verses(number,ids,extendedLanguages[lang]?"en":lang,ac.signal)])
      .then(async ([c,rows])=>{
        if (extendedLanguages[lang]) {
          const glosses=await Promise.all(Array.from({length:Math.ceil(rows.length/50)},(_,i)=>quran.wordMeanings(number,lang,i+1,ac.signal)));
          rows=attachMeanings(rows,glosses,lang);
        }
        if (ac.signal.aborted) return;
        const data = formatVerses(c,rows,ids.split(",").map(Number));
        setChapter(c);
        setVerses(data);
        if (data.some(v=>v.translations.length < ids.split(",").length)) toast.info("Some selected translations are unavailable for this chapter.");
      }).catch(()=>{ if (!ac.signal.aborted) fail(true); })
      .finally(()=>{ if (!ac.signal.aborted) loading(false); });
    return ()=>ac.abort();
  },[number,ids,lang,attempt]);
  return {chapter, verses, error, busy, retry:()=>retry(a=>a+1)};
}

// Share small public catalogs across chapter switches, never notes or user data.
const catalogs = new Map();
function useCatalog(fetch) {
  const [list, set] = useState(()=>catalogs.get(fetch) || empty);
  useEffect(()=>{
    let live = true;
    if (!catalogs.has(fetch)) fetch().then(items=>{
      if (items?.length) catalogs.set(fetch,items);
      if (live) set(items || empty);
    }).catch(()=>{});
    return ()=>{live=false;};
  },[fetch]);
  return list;
}

function Reader({number}) {
  const location = useLocation(), navigate = useNavigate();
  const requested = Number(new URLSearchParams(location.search).get("verse"));
  const [prefs, setPrefs] = useState(preferences);
  const { chapter,verses,error,busy,retry } = useChapter(number,prefs);
  const single = Number.isInteger(requested) && verses[requested-1] ? requested : 0;
  const chapters = useCatalog(qurancom.chapters), editions = useCatalog(qurancom.translations);
  const reciters = useCatalog(qurancom.reciters), tafsirs = useCatalog(qurancom.tafsirs);
  const {data, toggle} = useBookmarks();
  const saved = useMemo(()=>new Set(data.ayahs.map(a=>String(a.id))),[data.ayahs]);
  const noteStore = useVerseNotes();
  const {notes} = noteStore;
  const [panel, setPanel] = useState(null);
  const [pinned,setPinned] = useState(()=>{
    try {
      const keys=JSON.parse(sessionStorage.getItem("safw:pinned") || "[]");
      return [...new Set(keys.filter(k=>typeof k==="string" && /^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(k)))].slice(0,6);
    } catch {return [];}
  });
  function pin(keys) {
    setPinned(keys);
    try {sessionStorage.setItem("safw:pinned",JSON.stringify(keys));}
    catch {toast.info("Pins are available for this surah only");}
  }
  const [status,setStatus] = useState({});
  useEffect(()=>{if(error) setStatus({});},[error]);
  const [rail,setRail] = useState(()=>{
    try { return localStorage.getItem("safw:quran:rail")!=="closed"; }
    catch { return true; }
  });
  const [section,selectSection]=useState("Surah");
  const [desktop,wide]=useState(()=>window.matchMedia("(min-width:1024px)").matches);
  useEffect(()=>{
    const media=window.matchMedia("(min-width:1024px)");
    const change=()=>wide(media.matches);
    media.addEventListener("change",change);
    return ()=>media.removeEventListener("change",change);
  },[]);
  function toggleRail(tab="Surah",toggle=true) {
    if (!desktop) return open("navigate",current,{tab});
    const expand = !toggle || !rail;
    if (expand) selectSection(tab);
    if (expand===rail) return;
    if (window.scrollY>250) pending.current = current;
    setRail(expand);
    try { localStorage.setItem("safw:quran:rail",expand?"open":"closed"); }
    catch { /* The current tab still works. */ }
  }
  const [compact,compactBar]=useState(false);
  const [position, remember] = useState(1);
  const current = single || position;
  const player = useRef(null), area = useRef(null), bar = useRef(null);
  const pending = useRef(null);
  const pages = useMemo(()=>{
    const map = new Map();
    for (const v of verses) {
      if (!map.has(v.page_number)) map.set(v.page_number,[]);
      map.get(v.page_number).push(v);
    }
    return single ? [[verses[single-1]]] : [...map.values()];
  },[verses,single]);
  const open = useCallback((kind,n=1,props={})=>setPanel({kind,n,...props}),[]);
  const close = ()=>setPanel(null);
  const studySurah = id=>navigate("/quran/"+id,{state:{resource:panel.kind}});
  useEffect(()=>{
    const kind=location.state?.resource;
    if (verses.length && ["tafsir","lessons","reflections","answers","hadith","related","study","qiraat"].includes(kind)) {
      open(kind,1);
      navigate(location.pathname,{replace:true,state:null});
    }
  },[location,verses,open,navigate]);
  const releaseJump = useRef(()=>{});
  useEffect(()=>()=>releaseJump.current(),[]);
  const jump = useCallback(n=>{
    releaseJump.current();
    const root = area.current;
    const find = ()=>root?.querySelector('[data-ayah-row="'+n+'"]');
    if (!find()) return;
    const align = ()=>{
      const el = find();
      if (!el) return;
      el.classList.add("qr-arrival");
      el.scrollIntoView({behavior:"instant",block:"start"});
    };
    // Page fonts and interactive word rows can change the height above a
    // deep link. Keep it anchored until the reader takes control.
    const resize = new ResizeObserver(align);
    resize.observe(root);
    const events = ["wheel","touchstart","pointerdown","keydown"];
    const release = ()=>{
      resize.disconnect();
      clearTimeout(timer);
      events.forEach(event=>window.removeEventListener(event,release,true));
      find()?.classList.remove("qr-arrival");
    };
    const timer = setTimeout(release,2400);
    events.forEach(event=>window.addEventListener(event,release,{capture:true,passive:true}));
    releaseJump.current = release;
    align();
  },[]);
  const go = (s,n,showNote=false)=>{
    close();
    if (!single && s===number && location.hash==="#ayah="+n) jump(n);
    else navigate(path(s,n),{state:showNote?{note:n}:null});
  };

  useEffect(()=>{
    function keyboard(e) {
      if (panel || e.target.closest("input,textarea,select,[contenteditable=true]")) return;
      if (e.key===" " && status.active && !e.target.closest("button,a")) {
        e.preventDefault();player.current.toggle();return;
      }
    }
    document.addEventListener("keydown",keyboard);
    return ()=>document.removeEventListener("keydown",keyboard);
  },[panel,status.active]);

  const ready = verses.length>0 && !error;
  useEffect(()=>{ if (ready) trackEvent("quran_surah_opened"); },[ready,number]);
  useEffect(()=>{
    const n=location.state?.note;
    if (ready && Number.isInteger(n) && verses[n-1]) {
      open("note",n);
      navigate(location.pathname+location.hash,{replace:true,state:null});
    }
  },[location,ready,open,verses,navigate]);
  useEffect(()=>{
    if (ready && location.state?.autoplay) {
      navigate(location.pathname,{replace:true,state:null});
      player.current?.start(1);
    }
  },[location,navigate,ready]);
  const hash=new URLSearchParams(location.hash.slice(1));
  const target=single || Number(hash.get("ayah")) || 1;
  const followed=useRef("");
  useEffect(()=>{
    if (!ready || followed.current===location.key) return;
    const params=new URLSearchParams(location.hash.slice(1));
    const kind=params.get("study"), id=Number(params.get("edition"));
    if (!["tafsir","lessons","reflections","answers","hadith","related","study","qiraat"].includes(kind) ||
        !verses[target-1] || (kind==="tafsir" && id && !tafsirs.length)) return;
    followed.current=location.key;
    // A shared link should not overwrite the recipient's saved preference.
    open(kind,target,{linkedEdition:tafsirs.find(t=>t.id===id)?.id});
  },[ready,location.key,location.hash,target,tafsirs,verses,open]);
  useEffect(()=>{
    if (ready && location.hash) jump(target);
  },[location.hash,ready,jump,target]);

  useEffect(()=>{
    if (pending.current && !busy && !error) {
      const n = pending.current;
      pending.current = null;
      if (n>1 || window.scrollY>250) jump(n);
    }
  },[prefs,verses,busy,jump,error,rail]);

  useEffect(()=>{
    if (!chapter || error) return;

    const rows = area.current.getElementsByClassName("qr-anchor");
    let frame, previous, lastCompact;
    function measure() {
      frame = 0;
      const height = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.width = (height ? window.scrollY/height*100 : 0)+"%";
      const collapsed=window.scrollY>90;
      if(lastCompact!==collapsed) {
        lastCompact=collapsed;
        compactBar(collapsed);
      }
      const headerHeight=bar.current?.parentElement.offsetHeight || 80;
      const line=headerHeight+40;
      let lo=0, hi=rows.length;
      while (lo<hi) {
        const mid = (lo+hi)>>1;
        if (rows[mid].getBoundingClientRect().bottom < line) lo=mid+1;
        else hi=mid;
      }
      const linked = rows[target-1]?.getBoundingClientRect();
      const atLink = linked && Math.abs(linked.top - (headerHeight+12)) < 23;
      const n = single || (atLink ? target : Math.min(lo+1,rows.length));
      if (!n || n===previous) return;
      previous=n;
      remember(n);
      try { localStorage.setItem("deenguide:last-seen-surah",JSON.stringify({
        number,englishName:chapter.englishName,name:chapter.name,ayah:n,timestamp:Date.now()
      })); } catch { /* Device storage may be disabled. */ }
    }
    function scroll(){ if (!frame) frame=requestAnimationFrame(measure); }
    scroll();
    window.addEventListener("scroll",scroll,{passive:true});
    window.addEventListener("resize",scroll);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll",scroll);
      window.removeEventListener("resize",scroll);
    };
  },[chapter,number,prefs.mode,error,target,single]);

  function save(next) {
    if (prefs.mode!==next.mode || prefs.script!==next.script || prefs.size!==next.size || prefs.translationSize!==next.translationSize || prefs.layout!==next.layout ||
        prefs.font!==next.font || prefs.mushafLines!==next.mushafLines || prefs.meaning!==next.meaning || prefs.latin!==next.latin ||
        prefs.language!==next.language || prefs.translations.join()!==next.translations.join()) {
      const linked = area.current.querySelector('[data-ayah-row="'+target+'"]')?.getBoundingClientRect();
      const atLink = linked && Math.abs(linked.top - ((bar.current?.parentElement.offsetHeight || 80)+12)) < 23;
      pending.current = status.playing ? status.verse : panel?.n || (atLink ? target : current);
    }
    setPrefs(next);
    try {localStorage.setItem(prefKey,JSON.stringify(next));}
    catch {toast.info("Settings apply for this visit only");}
  }
  function bookmark(v) {
    const id = v.verse_key;
    toggle("ayahs",{id,surah:number,surah_name:chapter.englishName,ayah:v.verse_number,arabic:v.text_uthmani,
      translation:v.translations.map(t=>plain(t.text)+" — "+credit(editions,t.resource_id)).join("\n")});
    toast.success(saved.has(id)?"Bookmark removed":"Verse saved");
  }
  function format(v, options={arabic:true,translations:true,reference:true}, glyphs=false) {
    const code = prefs.script==="tajweed" ? "code_v2" : "code_"+prefs.font;
    const useCode = glyphs && prefs.glyphCopy && (prefs.script==="tajweed" || (prefs.script==="uthmani" && /^v[12]$/.test(prefs.font))) && v.words.every(w=>w[code]);
    return [
      options.arabic && (useCode ? v.words.map(w=>w[code]).join(" ") : prefs.script==="indopak" ? v.text_indopak : v.text_uthmani),
      options.translations && v.translations.map(t=>plain(t.text)+"\n— "+credit(editions,t.resource_id)).join("\n\n"),
      options.reference && chapter.englishName+" · Quran "+v.verse_key,
      options.link && window.location.origin+path(number,v.verse_number)
    ].filter(Boolean).join("\n\n");
  }
  async function copy(items,options) {
    try {
      await navigator.clipboard.writeText(items.map(v=>format(v,options,true)).join("\n\n"));
      toast.success("Copied");close();
    } catch {toast.error("Clipboard access unavailable");}
  }
  async function share(v,url) {
    close();
    try {
      if (navigator.share) await navigator.share({title:chapter.englishName,text:format(v),url});
      else {await navigator.clipboard.writeText(format(v)+"\n"+url);toast.success("Verse and link copied");}
    } catch(e) { if(e.name!=="AbortError")toast.error("Could not share this verse"); }
  }
  function play(n,plan) {
    releaseJump.current();
    player.current.start(n,plan || (single ? {to:n} : undefined));
    trackEvent("audio_played");
  }
  function action(e) {
    const button=e.target.closest("button");
    if (!button) return;
    const { action,word,src,id,edition }=button.dataset;
    const n=Number(button.dataset.n || button.closest("[data-ayah-row]")?.dataset.ayahRow);
    const verse=verses[n-1];
    if (word) {
      if (prefs.pronounce && src) player.current.sample(src);
      open("inspect",n,{word:Number(word)});
    } else if (action==="play") {
      if (status.verse===n && status.active) player.current.toggle();
      else play(n);
    } else if (action==="bookmark") bookmark(verse);
    else if (action==="copy") copy([verse]);
    else if (action==="share") open("share",n);
    else if (action) open(action,n,{id,edition:Number(edition),source:button.dataset.source});
  }
  const here = verses[current-1] || verses[0];
  const navigatorRail = desktop && rail && <Suspense fallback={<div/>}>
    <ReaderRail key={section} tab={section} select={selectSection}
      {...{chapters,verses,go,notes,saved,open,noteStore}} chapter={chapter || {number}} here={here || {}}/>
  </Suspense>;
  const readerClass = "qr qr-reader"+(rail?" with-rail":"");
  if (!chapter || error) return <div className={readerClass}>{navigatorRail}<div className="qr-wait">
    <Link to="/quran">← Quran</Link>
    {error ? <><p>Could not load the complete surah from Quran.com.</p><button onClick={retry}>Try again</button>
      <button onClick={()=>{save({...prefs,translations:[20],language:"en"});retry();}}>Use English defaults</button></> :
      <span role="status"><Loader2 className="animate-spin"/>Loading surah…</span>}
  </div></div>;
  async function pageBy(delta) {
    const page = here.page_number + delta;
    const first = verses.find(v=>v.page_number === page);
    if (first && first.verse_number > 1) return go(number,first.verse_number);
    try {
      const start = await qurancom.pageStart(page);
      go(...start.verse_key.split(":").map(Number));
    } catch {toast.error("Could not load this page");}
  }
  const controls = {studySurah,single,action,status,panel,chapter,chapters,verses,prefs,save,open,close,reciters,editions,tafsirs,go,play,player,notes,noteStore,saved,bookmark,copy,share,pinned,pin};
  return <div className={readerClass} style={{"--translation-size":prefs.translationSize+"px"}}>
    <div className={"qr-bar"+(compact?" compact":"")}>
      <div className="qr-place">
        <button aria-label="Reading bookmarks" title="Reading bookmarks" onClick={()=>open("places",current)}><BookMarked/></button>
        {!single && prefs.mode!=="verse" && <button disabled={here.page_number===1} aria-label="Previous page" onClick={()=>pageBy(-1)}><ArrowLeft/></button>}
        <button onClick={()=>toggleRail("Page",false)}>Page {here.page_number}</button>
        {!single && prefs.mode!=="verse" && <button disabled={here.page_number===604} aria-label="Next page" onClick={()=>pageBy(1)}><ArrowRight/></button>}
        <div className="grow"/>
        <button onClick={()=>toggleRail("Juz",false)}>Juz {here.juz_number}</button>
        <span aria-hidden>/</span>
        <button onClick={()=>toggleRail("Hizb",false)}>Hizb {here.hizb_number}</button>
      </div>
      <div className="qr-location">
        <Link aria-label="All surahs" to="/quran"><ArrowLeft/></Link>
        <button className="qr-chapter" aria-expanded={desktop?rail:panel?.kind==="navigate"}
          aria-controls={desktop && rail?"quran-navigator":undefined} onClick={()=>toggleRail()}><span>{number}. {chapter.englishName}</span><ChevronDown/></button>
      </div>
      <div className="qr-toolbar">
        <button className="qr-extra" aria-label="Saved notes and bookmarks" title="Saved notes and bookmarks" onClick={()=>toggleRail("Saved",false)}><NotebookPen/></button>
        <button className="qr-extra" aria-label="Find a verse" title="Find a verse" onClick={()=>toggleRail("Quran",false)}><Search/></button>
        <div className="qr-choice" role="group" aria-label="Reading mode">
          {Object.entries(modes).filter(([key])=>key!=="translation" || prefs.mode!=="verse").map(([mode,name])=>{
            const title=mode==="arabic" && prefs.mode==="verse"?"Reading":name;
            const Icon=mode==="verse"?List:mode==="arabic"?BookOpen:Languages;
            return <button key={mode} title={title} aria-label={title} aria-pressed={prefs.mode===mode}
              onClick={()=>save({...prefs,mode})}><Icon/><span>{title}</span></button>;
          })}
        </div>
        <button aria-label="Reading settings" title="Reading settings" onClick={()=>open("Arabic",current)}><Settings2/></button>
      </div>
      <div className="qr-phone-tabs" role="group" aria-label="Reading mode">
        <button aria-pressed={prefs.mode==="verse"} onClick={()=>save({...prefs,mode:"verse"})}><List/>Verse by Verse</button>
        <button aria-pressed={prefs.mode!=="verse"} onClick={()=>save({...prefs,mode:prefs.mode==="verse"?"arabic":prefs.mode})}><BookOpen/>Reading</button>
      </div>
      <div ref={bar} className="qr-meter"/>
    </div>
    {navigatorRail}
    <div className="qr-content">
    {prefs.script==="tajweed" && prefs.showRules && prefs.mode!=="translation" && <TajweedKey/>}
    <header className="qr-heading">
      <div className="qr-heading-title">
        <div><div className="sf-kicker">Surah {number}</div><h1>{chapter.englishName}</h1><p>{chapter.englishNameTranslation} · {chapter.revelationType} · {chapter.versesCount} verses</p></div>
        <span lang="ar" dir="rtl">{chapter.name}</span>
      </div>
      <div className="qr-flex">
        <button className="qr-primary" onClick={()=>status.active?player.current.toggle():play(single || 1)}>{status.playing?<Pause/>:<Play/>}{status.playing?"Pause":status.active?"Resume":"Listen"}</button>
        <button aria-label="Info" onClick={()=>open("info")}><Info/><span className="qr-info-label">Info</span></button>
        <button aria-label="Choose translation edition" className={"qr-edition"+(prefs.mode!=="verse"?" qr-reading-edition":"")} onClick={()=>open("Translation",current)}><Languages/><span>{credit(editions,prefs.translations[0])}</span>
          {prefs.translations.length>1 && " +"+(prefs.translations.length-1)}<ChevronDown/></button>
        {prefs.mode!=="verse" && <div role="group" aria-label="Reading text" className="qr-choice qr-reading-choice">
          <button aria-pressed={prefs.mode==="arabic"} onClick={()=>save({...prefs,mode:"arabic"})}>Arabic</button>
          <button aria-pressed={prefs.mode==="translation"} onClick={()=>save({...prefs,mode:"translation"})}>Translation</button>
        </div>}
      </div>
    </header>
    {single ? <div className="qr-flex qr-focus">
      <button disabled={single<=1} aria-label="Previous ayah" onClick={()=>navigate("?verse="+(single-1))}><ArrowLeft/></button>
      <button className="qr-primary" onClick={()=>go(number,single)}>Read {number}:{single} in surah</button>
      <button disabled={single>=verses.length} aria-label="Next ayah" onClick={()=>navigate("?verse="+(single+1))}><ArrowRight/></button>
    </div> : null}
    {busy && <p role="status">Updating translations…</p>}
    {pinned.length>0 && <div className="qr-flex qr-pins">
      <button onClick={()=>open("compare",current)}><Pin/>Compare · {pinned.join("  ·  ")}</button>
    </div>}
    {!single && number!==1 && number!==9 && prefs.mode!=="translation" && <img src="/bismillah.svg" className="qr-bismillah" alt="Bismillah"/>}
    <div ref={area} onClick={action} className="qr-verses">
      <WordTip container={area} prefs={prefs}/>
      {pages.map(list=><VersePage key={list[0].page_number} list={list} {...{prefs,editions,notes,saved,single}} eager={pages.length < 5 || list[0].page_number===verses[target-1]?.page_number || list[0].page_number===verses[status.verse-1]?.page_number}
        active={status.playing && list[0].page_number===verses[status.verse-1]?.page_number ? status.verse : 0}/>)}
    </div>
    <div className="qr-bottom qr-flex">
      {number>1 && <Link to={"/quran/"+(number-1)}><ArrowLeft/>Previous surah</Link>}
      {number<114 && <Link to={"/quran/"+(number+1)}>Next surah<ArrowRight/></Link>}
    </div>

    </div>
    <Player covered={!!panel} single={single} onNext={()=>{if(number<114)navigate("/quran/"+(number+1),{state:{autoplay:true}});}} ref={player} area={area} status={setStatus} name={chapter.englishName} {...{prefs,verses,number,open,reciters,editions,tafsirs}}/>
    {panel && <Suspense fallback={<div className="qr-overlay" role="status">Loading…</div>}><ReaderPanels {...controls}/></Suspense>}
  </div>;
}

export default function SurahReader() {
  const {number}=useParams();
  const {search}=useLocation();
  return /^[1-9]\d{0,2}$/.test(number) && +number<=114 ? <Reader key={number+search} number={+number}/> : <Link to="/quran">Choose a surah from 1 to 114</Link>;
}
