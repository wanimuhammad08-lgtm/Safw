import PracticeLinks from "../components/quran/PracticeLinks";
import VoiceSearch from "@/components/quran/VoiceSearch";
import { QuranSearch } from "@/components/quran/QuranSearch";
import { juzData } from "@/lib/juz";
import { LibraryHeader } from "@/components/LibraryHeader";
import { useEffect, useMemo, useState } from "react";
import { destination, digits, matchesChapter } from "@/components/quran/search";
import { Link, useNavigate } from "react-router-dom";
import { 
  Search, ChevronDown, BookOpen,
  Layers, Calendar, Star, Bookmark, BookmarkCheck
} from "lucide-react";
import { qurancom } from "@/lib/qurancom";
import { useAuth } from "@/context/AuthContext";
import { latestReading, readerKey } from "@/components/quran/readingLog";

const TABS = [
  { key: "surah", label: "Surah", icon: BookOpen },
  { key: "juz", label: "Juz", icon: Layers },
  { key: "revelation", label: "Revelation Order", icon: Calendar },
  { key: "favorites", label: "Favorites", icon: Star },
];

export default function Quran() {
  const navigate=useNavigate();
  const [list, setList] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("surah");
  const [sortAsc, setSortAsc] = useState(true);
  const [lastSeen, setLastSeen] = useState(null);

  const [favorites, setFavorites] = useState([]);
  const [showSearch, setShowSearch] = useState(false);


  const owner=useAuth().user?.id;
  const FAV_KEY=readerKey("favorites",owner);

  const SURAH_CACHE_KEY = "safw_chapters_v3";
  const SURAH_CACHE_TS_KEY = "safw_chapters_ts_v3";
  const CACHE_TTL = 86400000; // 24 hours in ms

  useEffect(() => {
    // 1. Try to load from localStorage cache first (instant)
    try {
      const cached = localStorage.getItem(SURAH_CACHE_KEY);
      const cachedTs = parseInt(localStorage.getItem(SURAH_CACHE_TS_KEY) || "0");
      if (cached && Date.now() - cachedTs < CACHE_TTL) {
        setList(JSON.parse(cached));
        setLoading(false);
        return; // Skip network fetch — data is fresh enough
      }
    } catch { /* Treat an unreadable cache as a miss. */ }

    // 2. Use the same metadata source as the reader
    qurancom.chapters()
      .then((d) => {
        setList(d);
        // Save to localStorage for next visit
        try {
          localStorage.setItem(SURAH_CACHE_KEY, JSON.stringify(d));
          localStorage.setItem(SURAH_CACHE_TS_KEY, String(Date.now()));
        } catch { /* The list is still available in memory. */ }
      })
      .catch((e) => setError(e?.response?.data?.detail || e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(()=>{
    function sync() {
      try {
        setLastSeen(latestReading(owner));
        const stored=JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
        setFavorites(Array.isArray(stored)?stored:[]);
      } catch { setFavorites([]); }
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("safw:activity",sync);
    return () => {
      window.removeEventListener("storage",sync);
      window.removeEventListener("safw:activity",sync);
    };
  }, [owner,FAV_KEY]);

  useEffect(() => {
    if (!showSearch) {
      setQ("");
    }
  }, [showSearch]);

  const toggleFav = (n, e) => {
    e.preventDefault();
    e.stopPropagation();
    let next;
    if (favorites.includes(n)) next = favorites.filter((x) => x !== n);
    else next = [...favorites, n];
    setFavorites(next);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* Session only. */ }
  };

  const direct=destination(q,list);
  const filteredSurahs = useMemo(() => {
    let base = [...list];
    
    if (tab === "favorites") {
      base = base.filter((s) => favorites.includes(s.number));
    }

    if (q) base=base.filter(s=>matchesChapter(s,q));

    if (tab === "revelation") {
      base.sort((a, b) => a.revelationOrder - b.revelationOrder);
    } else {
      base.sort((a, b) => a.number - b.number);
    }
    
    if (!sortAsc) {
      base.reverse();
    }
    return base;
  }, [list, tab, sortAsc, favorites, q]);

  return (
    <div className="sf-quran">
      <LibraryHeader title="Quran" arabic="القرآن"
        searching={showSearch} onSearch={tab === "juz" ? undefined : () => setShowSearch(v => !v)} />
      {/* Search Bar */}
      {showSearch && tab !== "juz" && (
        <div className="relative mb-6 animate-in slide-in-from-top-2 fade-in duration-200 z-20">
          <form className="relative" id="library-search" onSubmit={e=>e.preventDefault()}>
          <Search className="pointer-events-none absolute left-5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            autoFocus
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={event=>{
              if(event.key==="Escape") setShowSearch(false);
              if(event.key!=="Enter" || event.nativeEvent.isComposing || !q.trim()) return;
              if(direct?.url) { event.preventDefault(); navigate(direct.url); }
              else if(!direct) {
                const exact=filteredSurahs.find(s=>String(s.number)===digits(q));
                const match=exact || (filteredSurahs.length===1 && filteredSurahs[0]);
                if(match) { event.preventDefault(); navigate("/quran/"+match.number); }
              }
            }}
            aria-label="Search surahs" placeholder="Surah, 2:255, page, juz or hizb"
            className="w-full rounded-2xl border border-border/80 bg-card py-4 pl-12 pr-12 text-[15px] shadow-sm outline-none transition-colors focus:border-[#178b50]/50 focus:ring-2 focus:ring-[#178b50]/10"
          />
          <VoiceSearch value={q} onText={setQ}/>
          </form>
          {q.trim() && !direct && !loading && <QuranSearch home form="library-search" term={q} chapters={list}
            go={(s,n)=>navigate("/quran/"+s+"#ayah="+n)}/>}
        </div>
      )}

      {direct && tab!=="juz" && !loading && (direct.error ?
        <p role="status" className="mb-5 text-sm text-muted-foreground">{direct.error}</p> :
        <Link to={direct.url} className="dg-textlink mb-5 flex items-center gap-2"><BookOpen size={17}/>Go to {direct.label}</Link>)}
      {!q.trim() && lastSeen?.number && <Link className="dg-textlink mb-4 inline-flex" to={`/quran/${lastSeen.number}#ayah=${lastSeen.ayah || 1}`}>
        <BookOpen size={17}/>Continue reading {list[lastSeen.number-1]?.englishName || lastSeen.englishName} · Ayah {lastSeen.ayah || 1}
      </Link>}

      {!q.trim() && <>
        <PracticeLinks/>
        <Link to="/quran/learn" className="flex items-center gap-3 mb-5 border-b border-[#d9e5e1] pb-4 text-[#094d43]">
          <Layers size={20}/><span className="flex-1"><strong>Study tools</strong>
            <small className="block text-xs mt-1">Offline Quran, topics, dictionary, connected study and recitation</small></span>
          <span aria-hidden="true">→</span>
        </Link>
      </>}
      {/* Underline Tabs */}
      <div className="library-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            aria-pressed={tab === t.key} onClick={() => {setTab(t.key);if(t.key==="juz")setShowSearch(false);}}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Sort By Toggle */}
      {tab !== "juz" && !direct && filteredSurahs.length>0 && (
        <div className="sf-sort mb-4 flex justify-end">
          <h2>{tab === "favorites" ? "Favorites" : "Surahs"} <small>{filteredSurahs.length}</small></h2>
          <button 
            onClick={() => setSortAsc(!sortAsc)}
            className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
          >
            {sortAsc ? "Ascending" : "Descending"}
            <ChevronDown className={`h-4 w-4 transition-transform ${!sortAsc ? "rotate-180" : ""}`} />
          </button>
        </div>
      )}

      {/* Revelation Order Info */}
      {tab === "revelation" && (
        <aside className="mb-5 rounded-xl bg-[#e8f3f5] px-4 py-3 text-sm leading-relaxed text-[#204c55]">
          <strong>About this order</strong>
          <p>This list follows the revelation order reported by Quran.com. Scholars differ on the chronology,
            and parts of a surah may have been revealed at different times. The numbers here are the usual Mushaf numbers.</p>
        </aside>
      )}

      {loading ? (
        <div className="sf-surahs">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-2xl border border-border/40 bg-card p-4 sm:p-5">
              <div className="h-10 w-10 shrink-0 rounded-sm bg-muted animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-24 rounded bg-muted animate-pulse" />
                <div className="h-3 w-16 rounded bg-muted/70 animate-pulse" />
              </div>
              <div className="space-y-1 text-right">
                <div className="h-5 w-14 rounded bg-muted animate-pulse ml-auto" />
                <div className="h-3 w-10 rounded bg-muted/70 animate-pulse ml-auto" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>
      ) : direct && tab!=="juz" ? null : tab === "juz" ? (
        // JUZ VIEW
        <div className="space-y-6">
          {juzData.map((juz) => (
            <div key={juz.id} className="sf-juz rounded-xl bg-card p-4 sm:p-6 bg-accent/5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-medium text-[15px] text-foreground">Juz {juz.id}</h3>
                <Link to={"/quran/juz/"+juz.id} className="text-[13px] font-medium text-foreground underline hover:no-underline hover:text-primary transition-colors">
                  Read Juz
                </Link>
              </div>
              <div className="sf-surahs">
                {juz.surahs.map((sNum) => {
                  const surah = list.find((s) => s.number === sNum);
                  if (!surah) return null;
                  return <SurahRow key={sNum} ayah={sNum === juz.surahs[0] ? juz.ayah : 1} surah={surah} fav={favorites.includes(sNum)} toggleFav={toggleFav} />;
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        // SURAH / REVELATION / FAVORITES VIEW
        <div className="sf-surahs">
          {filteredSurahs.length === 0 ? (
            <div className="col-span-full py-12 text-center text-sm text-muted-foreground border border-dashed rounded-2xl border-border bg-card">
              {q.trim() ? "No matching Surah name. Use “Search the Quran” above for verse text, or enter a reference like 2:5." :
                tab === "favorites" ? "No favorites yet. Tap the bookmark icon on any Surah to add it." : "No Surahs found."}
            </div>
          ) : (
            filteredSurahs.map((s) => (
              <SurahRow key={s.number} surah={s} fav={favorites.includes(s.number)} toggleFav={toggleFav} />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function SurahRow({ ayah, surah, fav, toggleFav }) {
  return (
    <div className="cream surah-row flex items-center pr-1">
      <Link to={`/quran/${surah.number}${ayah ? "#ayah="+ayah : ""}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-4 pl-3 sm:pl-5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-card text-sm font-semibold text-primary">{surah.number}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{surah.englishName}</h3>
          <p className="text-xs text-muted-foreground">{surah.englishNameTranslation}</p>
        </div>
        <div className="text-right">
          <p lang="ar" dir="rtl" className="font-naskh text-2xl leading-[1.6] text-primary">{surah.name}</p>
          <p className="text-xs text-muted-foreground">{surah.numberOfAyahs} Ayahs</p>
        </div>
      </Link>
      <button aria-label={"Favorite " + surah.englishName} aria-pressed={fav}
        onClick={e => toggleFav(surah.number, e)} className="dg-round shrink-0">
        {fav ? <BookmarkCheck size={18}/> : <Bookmark size={18} className="text-muted-foreground"/>}
      </button>
    </div>
  );
}
