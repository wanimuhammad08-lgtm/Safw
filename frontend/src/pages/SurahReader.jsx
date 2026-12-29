import { useAuth } from "../context/AuthContext";
import { readerKey } from "../components/quran/readingLog";
import { useReadingActivity } from "../components/quran/ReadingActivity";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Bookmark, Pin, ArrowLeft, ArrowRight, ChevronDown, Info, Languages, Loader2, Pause, Play, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { flushSync } from "react-dom";
import usePassage from "../components/quran/usePassage";
import { groupPages, limits } from "../components/quran/passage";
import { RangeEnd, PageArrows, ModeIcon, useReaderHeader } from "../components/quran/ReaderChrome";
import { qurancom } from "../lib/qurancom";
import { useBookmarks } from "../lib/bookmarks";
import { trackEvent } from "../lib/analytics";
import { credit, plain, preferences, prefKey } from "../components/quran/reader";
import { TajweedKey } from "../components/quran/TajweedKey";
import { WordTip } from "../components/quran/Words";
import ChapterEnd from "../components/quran/ChapterEnd";
import { hasTranslation } from "../components/quran/translationGroups";
import { usePractice } from "../components/quran/usePractice";
import VersePage from "../components/quran/VersePage";
import { useVerseNotes } from "../components/quran/useVerseNotes";
import Player from "../components/quran/Player";
import "../components/quran/reader.css";

const ReaderRail = lazy(()=>import("../components/quran/ReaderRail"));
const ReaderPanels = lazy(()=>import("../components/quran/ReaderPanels"));

const empty = [];
const modes = {verse:"Verse by Verse",arabic:"Arabic",translation:"Translation"};
const path = (number,n)=>"/quran/"+number+"#ayah="+n;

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

function Reader({unit,id}) {
  const owner=useAuth().user?.id;
  const practice=usePractice(owner);
  const previewOnly=new URLSearchParams(window.location.search).get("preview")==="1";
  const location = useLocation(), navigate = useNavigate();
  const requested = Number(new URLSearchParams(location.search).get("verse"));
  const [prefs, setPrefs] = useState(preferences);
  // Start the Unicode face while fetching verses so a fast scroll never
  // has to wait for a page-specific glyph set to see readable text.
  useEffect(()=>{
    if (prefs.mode==="translation" || !document.fonts?.load) return;
    const face=prefs.script==="indopak"?"SafwIndoPak":
      prefs.script==="uthmani" && prefs.font==="amiri"?'"Amiri Quran"':"QpcHafs";
    document.fonts.load("32px "+face,"ا").catch(()=>{ /* Retain the local script fallback. */ });
  },[prefs.mode,prefs.script,prefs.font]);
  const scoped=unit!=="surah";
  const {parts,error,busy,retry}=usePassage(unit,id,prefs);
  const [cursor,point]=useState(null);
  const [audioNumber,chooseAudio]=useState(null);
  const [panel, setPanel] = useState(null);
  const piece=s=>parts.find(p=>p.chapter.number===s) || parts[0];
  const part=piece(panel?.surah || cursor?.surah);
  const audioPart=piece(audioNumber);
  const chapter=part?.chapter, verses=part?.verses || empty, number=chapter?.number || id;
  const single = !scoped && Number.isInteger(requested) && verses[requested-1] ? requested : 0;
  const chapters = useCatalog(qurancom.chapters), editions = useCatalog(qurancom.translations);
  const reciters = useCatalog(qurancom.reciters), tafsirs = useCatalog(qurancom.tafsirs);
  const {data, toggle} = useBookmarks();
  const saved = useMemo(()=>new Set(data.ayahs.map(a=>String(a.id))),[data.ayahs]);
  const noteStore = useVerseNotes();
  const {notes} = noteStore;
  useReadingActivity(owner,cursor,!previewOnly && !!cursor && !panel && !busy && !error);
  const [pinned,setPinned] = useState(()=>{
    try {
      const keys=JSON.parse(sessionStorage.getItem(readerKey("pinned",owner)) || "[]");
      return [...new Set(keys.filter(k=>typeof k==="string" && /^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(k)))].slice(0,6);
    } catch {return [];}
  });
  function pin(keys) {
    setPinned(keys);
    try {sessionStorage.setItem(readerKey("pinned",owner),JSON.stringify(keys));}
    catch {toast.info("Pins are available for this surah only");}
  }
  const [status,setStatus] = useState({});
  useEffect(()=>{if(error) setStatus({});},[error]);
  const [rail,setRail] = useState(()=>{
    try { return localStorage.getItem("safw:quran:rail")!=="closed"; }
    catch { return true; }
  });
  const [section,selectSection]=useState(unit[0].toUpperCase()+unit.slice(1));
  const [desktop,wide]=useState(()=>window.matchMedia("(min-width:1024px)").matches);
  useEffect(()=>{
    const media=window.matchMedia("(min-width:1024px)");
    const change=()=>wide(media.matches);
    media.addEventListener("change",change);
    return ()=>media.removeEventListener("change",change);
  },[]);
  function toggleRail(tab=section,toggle=true) {
    if (!desktop) return open("navigate",current,{tab,top:Math.max(0,bar.current?.parentElement.getBoundingClientRect().bottom || 0)});
    const expand = !toggle || !rail;
    if (expand) selectSection(tab);
    if (expand===rail) return;
    if (window.scrollY>250) pending.current = current;
    setRail(expand);
    try { localStorage.setItem("safw:quran:rail",expand?"open":"closed"); }
    catch { /* The current tab still works. */ }
  }

  const current=single || (cursor?.surah===number?cursor.n:part?.start) || 1;
  useReaderHeader(!!panel);
  const player = useRef(null), area = useRef(null), bar = useRef(null);
  const pending = useRef(null);
  const pages=useMemo(()=>groupPages(parts,single),[parts,single]);
  const visible=useMemo(()=>parts.flatMap(part=>part.visible),[parts]);
  const gaps=useMemo(()=>{
    const rows=single ? visible.filter(v=>v.verse_number===single) : visible;
    return prefs.translations.map(id=>({id,count:rows.filter(v=>!hasTranslation(v,id)).length})).filter(g=>g.count);
  },[visible,single,prefs.translations]);
  const fallback=useMemo(()=>visible.some(v=>v.translations.some(t=>t.source!=="quran-foundation")),[visible]);
  const open = useCallback((kind,n=1,props={})=>setPanel({kind,n,...props}),[]);
  const close = ()=>setPanel(null);
  const studySurah = id=>navigate("/quran/"+id,{state:{resource:panel.kind}});
  useEffect(()=>{
    const kind=location.state?.resource;
    if (verses.length && ["tafsir","lessons","reflections","answers","hadith","related","study","inspect"].includes(kind)) {
      open(kind,1);
      navigate(location.pathname,{replace:true,state:null});
    }
  },[location,verses,open,navigate]);
  const releaseJump = useRef(()=>{});
  useEffect(()=>()=>releaseJump.current(),[]);
  const jump = useCallback((n,s)=>{
    releaseJump.current();
    const root = area.current;
    const find = ()=>root?.querySelector((s?'[data-chapter="'+s+'"] ':"")+'[data-ayah-row="'+n+'"]');
    if (!find()) return;
    document.documentElement.dataset.readerJump="true";
    const align = ()=>{
      const el = find();
      if (!el) return;
      el.classList.add("qr-arrival");
      const height=bar.current?.parentElement.offsetHeight || 80;
      const gap=root.parentElement.querySelector(".qr-tajweed-key")?36:12;
      const top=el.getBoundingClientRect().top+window.scrollY-height-gap;
      window.scrollTo({top:Math.max(0,Math.round(top)),behavior:"instant"});
    };
    // Page fonts and interactive word rows can change the height above a
    // deep link. Keep it anchored until the reader takes control.
    const resize = new ResizeObserver(align);
    resize.observe(root);
    const events = ["wheel","touchstart","pointerdown","keydown"];
    const release = ()=>{
      delete document.documentElement.dataset.readerJump;
      resize.disconnect();
      events.forEach(event=>window.removeEventListener(event,release,true));
      find()?.classList.remove("qr-arrival");
    };
    events.forEach(event=>window.addEventListener(event,release,{capture:true,passive:true}));
    releaseJump.current = release;
    align();
  },[]);
  const go = (s,n,showNote=false)=>{
    close();
    if (!scoped && !single && s===number && location.hash==="#ayah="+n) jump(n);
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
  useEffect(()=>{
    if(!ready) return;
    const root=area.current;
    function studyWord({detail:button}) {
      const surah=Number(button.closest("[data-chapter]")?.dataset.chapter);
      open("inspect",Number(button.dataset.n),{surah,word:Number(button.dataset.word)});
    }
    root.addEventListener("studyword",studyWord);
    return ()=>root.removeEventListener("studyword",studyWord);
  },[ready,open]);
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
    if (!["tafsir","lessons","reflections","answers","hadith","related","study"].includes(kind) ||
        !verses[target-1] || (kind==="tafsir" && id && !tafsirs.length)) return;
    followed.current=location.key;
    // A shared link should not overwrite the recipient's saved preference.
    open(kind,target,{linkedEdition:tafsirs.find(t=>t.id===id)?.id});
  },[ready,location.key,location.hash,target,tafsirs,verses,open]);
  useEffect(()=>{
    if (!scoped && ready && location.hash) jump(target);
  },[location.hash,ready,jump,target,scoped]);

  useLayoutEffect(()=>{
    // Wait until the dialog releases its scroll lock before re-anchoring.
    if (pending.current && !busy && !error && !panel) {
      const n = pending.current;
      pending.current = null;
      if (window.scrollY>250 || (!scoped && n>1)) jump(n,number);
    }
  },[prefs,verses,busy,jump,error,rail,panel,number,scoped]);

  useEffect(()=>{
    if (!visible.length || error) return;

    const rows = area.current.getElementsByClassName("qr-anchor");
    let frame, previous;
    function measure() {
      frame = 0;
      const height = document.documentElement.scrollHeight - window.innerHeight;
      const headerHeight=bar.current?.parentElement.offsetHeight || 80;
      const line=(bar.current?.parentElement.getBoundingClientRect().bottom || headerHeight)+48;
      let lo=0, hi=rows.length;
      while (lo<hi) {
        const mid = (lo+hi)>>1;
        if (rows[mid].getBoundingClientRect().bottom < line) lo=mid+1;
        else hi=mid;
      }
      const linked = !scoped && rows[target-1]?.getBoundingClientRect();
      const atLink = linked && (rows[target-1].classList.contains("qr-arrival") || Math.abs(linked.top - (headerHeight+23)) < 23);
      // A short final page may never reach the toolbar, even at maximum scroll.
      if (!single && !atLink && height>0 && window.scrollY>=height-1 &&
          visible[lo]?.page_number!==visible.at(-1).page_number && lo<visible.length) {
        lo=visible.findIndex(v=>v.page_number===visible.at(-1).page_number);
      }
      const index=single || (atLink?target:Math.min(lo+1,rows.length));
      const row=visible[index-1];
      // Track ayahs, not header height, player space or footer padding.
      if (bar.current && row) {
        const finished=height>0 && window.scrollY>=height-1;
        bar.current.style.width=(single || finished?100:index/visible.length*100)+"%";
      }
      if(!row || row.verse_key===previous) return;
      previous=row.verse_key;
      const [number,n]=row.verse_key.split(":").map(Number);
      const chapter=parts.find(p=>p.chapter.number===number).chapter;
      point({surah:number,n});
      if(previewOnly) return;
      try { localStorage.setItem(readerKey("last",owner),JSON.stringify({
        number,englishName:chapter.englishName,name:chapter.name,ayah:n,timestamp:Date.now()
      })); } catch { /* Device storage may be disabled. */ }
    }
    function scroll(){ if (!frame) frame=requestAnimationFrame(measure); }
    const observer=new ResizeObserver(scroll);
    observer.observe(area.current);
    scroll();
    window.addEventListener("scroll",scroll,{passive:true});
    window.addEventListener("resize",scroll);
    return ()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll",scroll);
      window.removeEventListener("resize",scroll);
    };
  },[visible,parts,scoped,prefs.mode,error,target,single,owner,previewOnly]);

  function save(next) {
    if (prefs.mode!==next.mode || prefs.script!==next.script || prefs.size!==next.size || prefs.translationSize!==next.translationSize || prefs.wordSize!==next.wordSize || prefs.layout!==next.layout ||
        prefs.font!==next.font || prefs.mushafLines!==next.mushafLines || prefs.meaning!==next.meaning || prefs.latin!==next.latin ||
        prefs.language!==next.language || prefs.translations.join()!==next.translations.join()) {
      const linked = !scoped && area.current?.querySelector('[data-ayah-row="'+target+'"]')?.getBoundingClientRect();
      const atLink = linked && Math.abs(linked.top - ((bar.current?.parentElement.offsetHeight || 80)+23)) < 23;
      pending.current = status.playing ? status.verse : panel?.n || (atLink ? target : current);
    }
    setPrefs(next);
    try {localStorage.setItem(prefKey,JSON.stringify(next));}
    catch {toast.info("Settings apply for this visit only");}
  }
  function bookmark(v) {
    const number=Number(v.verse_key.split(":")[0]);
    const chapter=piece(number).chapter;
    const id = v.verse_key;
    toggle("ayahs",{id,surah:number,surah_name:chapter.englishName,ayah:v.verse_number,arabic:v.text_uthmani,
      translation:v.translations.map(t=>plain(t.text)+" — "+credit(editions,t.resource_id)).join("\n")});
    toast.success(saved.has(id)?"Bookmark removed":"Verse saved", {id:"verse-bookmark-"+id});
  }
  function format(v, options={arabic:true,translations:true,reference:true}, glyphs=false) {
    const number=Number(v.verse_key.split(":")[0]);
    const chapter=piece(number).chapter;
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
  function play(n,plan,source=part) {
    releaseJump.current();
    if (audioPart!==source) flushSync(()=>chooseAudio(source.chapter.number));
    player.current.start(n,plan || (single ? {to:n} : undefined));
    trackEvent("audio_played");
  }
  function action(e) {
    const button=e.target.closest("button");
    if (!button) return;
    const { action,word,src,id,edition }=button.dataset;
    const n=Number(button.dataset.n || button.closest("[data-ayah-row]")?.dataset.ayahRow);
    const surah=Number(button.closest("[data-chapter]")?.dataset.chapter) || number;
    const source=piece(surah);
    const verse=source.verses[n-1];
    if (word) {
      if (prefs.pronounce && src) player.current.sample(src);
      if(!prefs.hoverMeaning && !prefs.hoverLatin) open("inspect",n,{word:Number(word),surah});
    } else if (action==="playOnly") {
      play(n,{to:n},source);
      close();
    } else if (action==="play") {
      if (audioPart===source && status.verse===n && status.active) player.current.toggle();
      else play(n,undefined,source);
    } else if (action==="bookmark") bookmark(verse);
    else if (action==="practice") navigate("/quran/practice?tab=hifz&s="+surah+"&n="+n);
    else if (action==="copy") copy([verse]);
    else if (action==="share") open("share",n,{surah});
    else if (action==="tafsir" && edition==="157" && verse?.verse_key==="37:110") open("tafsir",n,{surah,linkedEdition:157});
    else if (action) open(action,n,{surah,id,edition:Number(edition),source:button.dataset.source});
  }
  const here = verses[current-1] || verses[0];
  const range=(kind,num)=>{
    close();
    if(kind===unit && num===id) window.scrollTo({top:0,behavior:"instant"});
    else navigate("/quran/"+kind+"/"+num);
  };
  const navigatorRail = desktop && rail && <Suspense fallback={<div/>}>
    <ReaderRail close={()=>toggleRail()} key={section+number} tab={section} select={selectSection}
      {...{chapters,verses,go,range}} chapter={chapter || {number}} here={here || {}}/>
  </Suspense>;
  const readerClass = "qr qr-reader"+(rail?" with-rail":"");
  if (!chapter || error) return <div className={readerClass}>{navigatorRail}<div className="qr-wait">
    <Link to="/quran">← Quran</Link>
    {error ? <><p>Could not load the complete {unit} from Quran.com.</p><button onClick={retry}>Try again</button>
      <button onClick={()=>{save({...prefs,translations:[20],language:"en"});retry();}}>Use English defaults</button></> :
      <span role="status"><Loader2 className="animate-spin"/>Loading {unit}…</span>}
  </div></div>;
  const readingChoice=prefs.mode!=="verse" && <div role="group" aria-label="Reading text" className="qr-choice qr-reading-choice">
          <button aria-pressed={prefs.mode==="arabic"} onClick={()=>save({...prefs,mode:"arabic"})}>Arabic</button>
          {prefs.mode==="translation" ?
            <button aria-pressed="true" aria-label="Choose translation edition" title={credit(editions,prefs.translations[0])}
              onClick={()=>open("Translation",current)}>Translation<ChevronDown/></button> :
            <button aria-pressed="false" onClick={()=>save({...prefs,mode:"translation"})}>Translation</button>}
        </div>;
  const controls = {practice,studySurah,single,first:single || part.start,last:single || part.end,action,status:part===audioPart?status:{},panel,chapter,chapters,verses,prefs,save,
    open:(kind,n,options)=>open(kind,n,{surah:number,...options}),range,close,reciters,editions,tafsirs,go,play,player,notes,noteStore,saved,bookmark,copy,share,pinned,pin};
  return <div className={readerClass} style={{"--translation-size":prefs.translationSize+"px"}}>
    <div aria-hidden="true" className="qr-bar-space"/>
    <div className="qr-bar">
      <div className="qr-place">
        <button aria-label={"Save Page "+here.page_number} title="Reading bookmarks" onClick={()=>open("places",here.verse_number)}><Bookmark/></button>
        <button onClick={()=>toggleRail("Page",false)}>Page {here.page_number}</button>
        <div className="grow"/>
        <button onClick={()=>toggleRail("Juz",false)}>Juz {here.juz_number}</button>
        <span aria-hidden>/</span>
        <button onClick={()=>toggleRail("Hizb",false)}>Hizb {here.hizb_number}</button>
      </div>
      <div className="qr-location">
        <button className="qr-chapter" aria-expanded={desktop?rail:panel?.kind==="navigate"}
          aria-controls={desktop && rail?"quran-navigator":undefined} onClick={()=>toggleRail()}><span>{number}. {chapter.englishName}</span><ChevronDown/></button>
      </div>
      <div className="qr-toolbar">
        <div className="qr-choice qr-modes" role="group" aria-label="Reading mode">
          {Object.entries(modes).filter(([key])=>key!=="translation" || prefs.mode!=="verse").map(([mode,name])=>{
            const title=mode==="arabic" && prefs.mode==="verse"?"Reading":name;

            return <button key={mode} title={title} aria-label={title} aria-pressed={prefs.mode===mode}
              onClick={()=>save({...prefs,mode})}><ModeIcon mode={title==="Reading"?"reading":mode}/><span>{title}</span></button>;
          })}
        </div>
        <button aria-label="Reading settings" title="Reading settings" onClick={()=>open("Arabic",current)}><SlidersHorizontal className="qr-settings-icon"/></button>
      </div>
      <div ref={bar} className="qr-meter"/>
    </div>
    {navigatorRail}
    <div className="qr-content">
    {prefs.script==="tajweed" && prefs.showRules && prefs.mode!=="translation" && <TajweedKey/>}
    {scoped ? <div className="qr-range-tools">
      <h1>{unit[0].toUpperCase()+unit.slice(1)} {id}</h1>
      {readingChoice || <button onClick={()=>open("Translation",current)}>{credit(editions,prefs.translations[0])}<ChevronDown/></button>}
    </div> : <header className="qr-heading">
      <div className="qr-heading-title">
        <div><div className="sf-kicker">Surah {number}</div><h1>{chapter.englishName}</h1><p>{chapter.englishNameTranslation} · {chapter.revelationType} · {chapter.versesCount} verses</p></div>
        <span lang="ar" dir="rtl">{chapter.name}</span>
      </div>
      <div className="qr-flex">
        <button className="qr-primary" onClick={()=>status.active?player.current.toggle():play(single || 1)}>{status.playing?<Pause/>:<Play/>}{status.playing?"Pause":status.active?"Resume":"Listen"}</button>
        <button aria-label="Info" onClick={()=>open("info")}><Info/><span className="qr-info-label">Info</span></button>
        {!readingChoice && <button aria-label="Choose translation edition" className="qr-edition" onClick={()=>open("Translation",current)}><Languages/><span>{credit(editions,prefs.translations[0])}</span>
          {prefs.translations.length>1 && " +"+(prefs.translations.length-1)}<ChevronDown/></button>}
        {readingChoice}
      </div>
    </header>}
    {single ? <div className="qr-flex qr-focus">
      <button disabled={single<=1} aria-label="Previous ayah" onClick={()=>navigate("?verse="+(single-1))}><ArrowLeft/></button>
      <button className="qr-primary" onClick={()=>go(number,single)}>Read {number}:{single} in surah</button>
      <button disabled={single>=verses.length} aria-label="Next ayah" onClick={()=>navigate("?verse="+(single+1))}><ArrowRight/></button>
    </div> : null}
    {busy && <p role="status">Updating translations…</p>}
    {!busy && !single && gaps.length>0 && prefs.mode!=="arabic" && <div className="qr-version" role="status">
      {gaps.map(({id,count})=><div key={id}><bdi>{credit(editions,id)}</bdi> · Translation unavailable for {count} {count===1?"verse":"verses"} in this passage.</div>)}
      <button onClick={()=>open("Translation",current)}>Choose another translation</button>
      <button onClick={()=>{pending.current=current;retry();}}>Retry</button>
    </div>}
    {!busy && fallback && prefs.mode!=="arabic" && <div className="qr-version" role="status">
      Some translations use the public Quran.com edition. Wording and footnotes may differ.
      <button onClick={()=>{pending.current=current;retry();}}>Retry latest edition</button>
    </div>}
    {pinned.length>0 && <div className="qr-flex qr-pins">
      <button onClick={()=>open("compare",current)}><Pin/>Compare · {pinned.join("  ·  ")}</button>
    </div>}
    {!scoped && !single && number!==1 && number!==9 && prefs.mode!=="translation" && <img src="/bismillah.svg" className="qr-bismillah" alt="Bismillah"/>}
    <div ref={area} onClick={action} className="qr-verses">
      <WordTip container={area} prefs={prefs}/>
      {pages.map(({part:section,page,list},i)=>{
        const s=section.chapter.number;
        const showFolio=pages[i+1]?.page!==page;
        return <div data-page={page} data-chapter={s} key={s+"-"+page}>
          {scoped && list[0].verse_number===1 && <>
            <Link to={"/quran/"+s} className="qr-part-name">{s}. {section.chapter.englishName}</Link>
            {s!==1 && s!==9 && prefs.mode!=="translation" && <img src="/bismillah.svg" className="qr-bismillah" alt="Bismillah"/>}
          </>}
          <VersePage marks={practice.data.marks} chapterName={section.chapter.englishName} {...{list,prefs,editions,notes,saved,single,showFolio}}
            eager={pages.length<5 || (!scoped && page===verses[target-1]?.page_number) || (audioPart===section && page===section.verses[status.verse-1]?.page_number)}
            active={status.playing && audioPart===section && page===section.verses[status.verse-1]?.page_number ? status.verse : 0}/>
        </div>;
      })}
    </div>
    {scoped?<RangeEnd {...{unit,id}}/>:!single && <ChapterEnd {...{chapter,chapters}}/>}
    </div>
    {!single && prefs.mode!=="verse" && <PageArrows page={here.page_number} pages={pages} unit={unit} area={area} range={range}/>}
    <Player key={audioPart.chapter.number} covered={!!panel} single={single} first={audioPart.start} last={audioPart.end}
      onNext={()=>{
        const next=parts[parts.indexOf(audioPart)+1];
        if(next) play(next.start,undefined,next);
        else if(!scoped && audioPart.chapter.number<114) navigate("/quran/"+(audioPart.chapter.number+1),{state:{autoplay:true}});
      }}
      save={save} ref={player} area={area} status={setStatus} name={audioPart.chapter.englishName} verses={audioPart.verses} number={audioPart.chapter.number}
      open={(kind,n,options)=>open(kind,n,{...options,surah:audioPart.chapter.number})} {...{prefs,reciters,editions,tafsirs}}/>
    {panel && <Suspense fallback={<div className="qr-overlay" role="status">Loading…</div>}><ReaderPanels {...controls}/></Suspense>}
  </div>;
}

export default function SurahReader() {
  const {number,unit="surah"}=useParams();
  const {search}=useLocation();
  return /^[1-9]\d{0,2}$/.test(number) && Object.hasOwn(limits,unit) && +number<=limits[unit] ? <Reader key={unit+number+search} id={+number} unit={unit}/> : <Link to="/quran">Choose a surah from 1 to 114</Link>;
}
