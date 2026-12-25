import { juzData } from "@/lib/juz";
import { LibraryHeader } from "@/components/LibraryHeader";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { 
  Search, ChevronDown, BookOpen,
  Layers, Calendar, Star, Bookmark, BookmarkCheck
} from "lucide-react";
import { quran } from "@/lib/api";
import { useBookmarks } from "@/lib/bookmarks";

const TABS = [
  { key: "surah", label: "Surah", icon: BookOpen },
  { key: "juz", label: "Juz", icon: Layers },
  { key: "revelation", label: "Revelation Order", icon: Calendar },
  { key: "favorites", label: "Favorites", icon: Star },
];

const LAST_SEEN_KEY = "deenguide:last-seen-surah";

const FAV_KEY = "deenguide:fav-surahs";

// Standard Egyptian Chronological Order (Surah number to Revelation Order)
const REVELATION_ORDER = {
  1:5, 2:87, 3:89, 4:92, 5:112, 6:55, 7:39, 8:88, 9:113, 10:51,
  11:52, 12:53, 13:96, 14:72, 15:54, 16:70, 17:50, 18:69, 19:44, 20:45,
  21:73, 22:103, 23:74, 24:102, 25:42, 26:47, 27:48, 28:49, 29:85, 30:84,
  31:57, 32:75, 33:90, 34:58, 35:43, 36:41, 37:56, 38:38, 39:59, 40:60,
  41:61, 42:62, 43:63, 44:64, 45:65, 46:66, 47:95, 48:111, 49:106, 50:34,
  51:67, 52:76, 53:23, 54:37, 55:97, 56:46, 57:94, 58:105, 59:101, 60:91,
  61:109, 62:110, 63:104, 64:108, 65:99, 66:107, 67:77, 68:2, 69:78, 70:79,
  71:71, 72:40, 73:3, 74:4, 75:31, 76:98, 77:33, 78:80, 79:81, 80:24,
  81:7, 82:82, 83:86, 84:83, 85:27, 86:36, 87:8, 88:68, 89:10, 90:35,
  91:26, 92:9, 93:11, 94:12, 95:28, 96:1, 97:25, 98:100, 99:93, 100:14,
  101:30, 102:16, 103:13, 104:32, 105:19, 106:29, 107:17, 108:15, 109:18, 110:114,
  111:6, 112:22, 113:20, 114:21
};

export default function Quran() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("surah");
  const [sortAsc, setSortAsc] = useState(true);
  const [lastSeen, setLastSeen] = useState(null);

  const [favorites, setFavorites] = useState([]);
  const [showSearch, setShowSearch] = useState(false);


  useBookmarks();

  const SURAH_CACHE_KEY = "dg_surah_list_v2";
  const SURAH_CACHE_TS_KEY = "dg_surah_list_ts";
  const CACHE_TTL = 86400000; // 24 hours in ms

  useEffect(() => {
    // 1. Try to load from localStorage cache first (instant)
    try {
      const cached = localStorage.getItem(SURAH_CACHE_KEY);
      const cachedTs = parseInt(localStorage.getItem(SURAH_CACHE_TS_KEY) || "0");
      if (cached && Date.now() - cachedTs < CACHE_TTL) {
        setList(JSON.parse(cached));
        setLoading(false);
        refreshLocal();
        return; // Skip network fetch — data is fresh enough
      }
    } catch { /* Treat an unreadable cache as a miss. */ }

    // 2. No valid cache — fetch from backend
    quran
      .surahs()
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
    refreshLocal();
    const sync = () => refreshLocal();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (!showSearch) {
      setQ("");
    }
  }, [showSearch]);

  const refreshLocal = () => {
    try {
      setLastSeen(JSON.parse(localStorage.getItem(LAST_SEEN_KEY) || "null"));

      setFavorites(JSON.parse(localStorage.getItem(FAV_KEY) || "[]"));
    } catch {
      setFavorites([]);
    }
  };

  const toggleFav = (n, e) => {
    e.preventDefault();
    e.stopPropagation();
    let next;
    if (favorites.includes(n)) next = favorites.filter((x) => x !== n);
    else next = [...favorites, n];
    setFavorites(next);
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  };

  const filteredSurahs = useMemo(() => {
    let base = [...list];
    
    if (tab === "favorites") {
      base = base.filter((s) => favorites.includes(s.number));
    }

    if (q) {
      const t = q.toLowerCase();
      base = base.filter(
        (s) =>
          s.englishName.toLowerCase().includes(t) ||
          s.englishNameTranslation.toLowerCase().includes(t) ||
          String(s.number).includes(t)
      );
    }

    if (tab === "revelation") {
      base.sort((a, b) => {
        const revA = REVELATION_ORDER[a.number] || 999;
        const revB = REVELATION_ORDER[b.number] || 999;
        return revA - revB;
      });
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
          <Search className="pointer-events-none absolute left-5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            autoFocus
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search surahs" placeholder="Search by name or surah number"
            className="w-full rounded-2xl border border-border/80 bg-card py-4 pl-12 pr-5 text-[15px] shadow-sm outline-none transition-colors focus:border-[#178b50]/50 focus:ring-2 focus:ring-[#178b50]/10"
          />
        </div>
      )}

      {lastSeen?.number && <Link className="dg-textlink mb-4 inline-flex" to={`/quran/${lastSeen.number}#ayah=${lastSeen.ayah || 1}`}>
        <BookOpen size={17}/>Continue reading {lastSeen.englishName} · Ayah {lastSeen.ayah || 1}
      </Link>}

      {/* Underline Tabs */}
      <div className="library-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            aria-pressed={tab === t.key} onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Sort By Toggle */}
      {tab !== "juz" && (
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
        <div className="mb-6 rounded-lg border border-[#2ca4ab]/20 bg-[#2ca4ab]/5 p-4 text-[13px] leading-relaxed text-foreground/80">
          This view shows the chronological order of Surahs in the Quran based on when they were revealed to the Prophet Muhammad ﷺ. The chronology is a subject of scholarly opinion and some Surahs were revealed in parts at different times. The ordering here is based on the work of Tanzil.net. [Note: the compiled Mushaf order from al-Fatiha to al-Nas is a matter of consensus.]
        </div>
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
      ) : tab === "juz" ? (
        // JUZ VIEW
        <div className="space-y-6">
          {juzData.map((juz) => (
            <div key={juz.id} className="sf-juz rounded-xl bg-card p-4 sm:p-6 bg-accent/5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-medium text-[15px] text-foreground">Juz {juz.id}</h3>
                <Link to={`/quran/${juz.surahs[0]}#ayah=${juz.ayah}`} className="text-[13px] font-medium text-foreground underline hover:no-underline hover:text-primary transition-colors">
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
              {tab === "favorites" ? "No favorites yet. Tap the bookmark icon on any Surah to add it." : "No Surahs found."}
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
