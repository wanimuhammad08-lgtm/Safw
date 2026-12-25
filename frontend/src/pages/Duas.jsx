import { LibraryHeader } from "@/components/LibraryHeader";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, ChevronDown, Loader2 } from "lucide-react";
import { BookOpen, Cloud, Droplets, HandMetal, HeartPulse, Home, MapPin, Moon, MoreHorizontal, Plane, Shield, Shirt, Sun, Users, UtensilsCrossed } from "lucide-react";
import { duas as duasApi } from "@/lib/api";
import { trackEvent } from "@/lib/analytics";

const groups = [
  ["Daily routine", ["morning-evening","sleeping","restroom","garment","food-drink","home-mosque"]],
  ["Prayer & pilgrimage", ["prayer","hajj-umrah"]],
  ["Care & protection", ["hardship","sickness-death"]],
  ["Family & travel", ["social","travel"]],
  ["Nature & other occasions", ["nature","others"]]
];
const SECTION_ORDER = groups.map(([label]) => label);
function sectionOf(id) {
  return groups.find(([,ids]) => ids.includes(id))?.[0] || SECTION_ORDER[SECTION_ORDER.length-1];
}

const Icons = { Cloud, Droplets, HandMetal, HeartPulse, Home, MapPin, Moon, MoreHorizontal, Plane, Shield, Shirt, Sun, Users, UtensilsCrossed };
const DynIcon = ({ name, size = 20 }) => {
  const Comp = Icons[name] || BookOpen;
  return <Comp size={size} strokeWidth={1.5} />;
};

export default function Duas() {
  const [error,setError] = useState("");
  const [filter,setFilter] = useState("All");
  const [sections, setSections] = useState({});
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [topicLists, setTopicLists] = useState({});
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchError,setSearchError] = useState(false);
  const [searching, setSearching] = useState(false);
  const [allCats, setAllCats] = useState([]);
  const searchRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const CATS_KEY = "dg_duas_cats_v3";
    const CATS_TS_KEY = "dg_duas_cats_ts_v3";
    const CACHE_TTL = 86400000; // 24h
    const applyCategories = (cats) => {
      setAllCats(cats);
      const grouped = {};
      cats.forEach((cat) => {
        const s = sectionOf(cat.id);
        if (!grouped[s]) grouped[s] = [];
        grouped[s].push(cat);
      });
      for (const [label,ids] of groups) {
        grouped[label]?.sort((a,b) => ids.indexOf(a.id)-ids.indexOf(b.id));
      }
      setSections(grouped);
    };
    try {
      const cached = localStorage.getItem(CATS_KEY);
      const cachedTs = parseInt(localStorage.getItem(CATS_TS_KEY) || "0");
      if (cached && Date.now() - cachedTs < CACHE_TTL) {
        applyCategories(JSON.parse(cached));
        setLoading(false);
        return;
      }
    } catch { /* Fetch categories when the browser cache is unavailable or invalid. */ }
    duasApi.categories().then((cats) => {
      applyCategories(cats);
      try {
        localStorage.setItem(CATS_KEY, JSON.stringify(cats));
        localStorage.setItem(CATS_TS_KEY, String(Date.now()));
      } catch { /* Categories remain available in memory. */ }
    }).catch(() => setError("Could not load the Dua library. Please try again later.")).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (showSearch) searchRef.current?.focus();
    else { setSearchResults([]); setSearchQuery(""); }
  }, [showSearch]);

  useEffect(() => {
    let valid = true;
    setSearchResults([]);
    setSearchError(false);
    setSearching(false);
    if (searchQuery.trim().length < 2) return;
    const timer = setTimeout(() => {
      setSearching(true);
      duasApi.search(searchQuery).then(list => { if (valid) setSearchResults(list); })
        .catch(() => { if (valid) setSearchError(true); })
        .finally(() => { if (valid) setSearching(false); });
    }, 300);
    return () => { valid = false; clearTimeout(timer); };
  }, [searchQuery]);

  const handleToggle = async (catId) => {
    if (expanded === catId) { setExpanded(null); return; }
    setExpanded(catId);
    // Track dua category open
    const cat = allCats.find(c => c.id === catId);
    trackEvent('dua_opened', 'duas', { category: cat?.title || catId });
    if (!topicLists[catId]) {
      try {
        const data = await duasApi.category(catId);
        setTopicLists(prev => ({...prev, [catId]: data.topics || []}));
      } catch {
        setTopicLists(prev => ({...prev,[catId]:null}));
      }
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "60vh" }}>
        <Loader2 size={28} className="animate-spin" style={{ color: "hsl(var(--primary))" }} />
      </div>
    );
  }

  return (
    <div className="sf-duas mx-auto max-w-[1034px]">
      <LibraryHeader title="Duas & Dhikr" arabic="الأدعية والأذكار"
        searching={showSearch} onSearch={() => {
          setShowSearch(v => !v);
          setSearchQuery("");
        }} />

      {showSearch && <div className="mb-5">
        <label className="flex items-center gap-3 rounded-xl border bg-card px-4">
          <Search size={18}/><input ref={searchRef} maxLength={180} aria-label="Search duas" placeholder="Search duas and topics"
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full bg-transparent py-3"/>
        </label>
        {searching && <Loader2 className="mx-auto my-3 animate-spin" size={18}/>}
        {searchError && <p role="alert">Dua search unavailable.</p>}
        {searchResults.slice(0,10).map((r,i) => <button key={i}
          onClick={() => navigate("/duas/topic/"+(r.type === "topic" ? r.id : r.topic_id + "#dua-" + r.id))}
          className="flex w-full justify-between gap-2 border-b py-3 text-left text-sm">
          {r.title}<small className="shrink-0 text-muted-foreground">{r.type === "topic" ? "Topic" : ["Dua " + r.id, r.grade].filter(Boolean).join(" · ")}</small>
        </button>)}
      </div>}
      {error && <p role="alert">{error}</p>}
      <div className="dua-filters" aria-label="Filter dua sections">
        {["All",...SECTION_ORDER].map((label,index) => <button key={label} aria-pressed={filter===label} onClick={() => {setFilter(label);setExpanded(null);}}>
          {["All","Daily","Worship","Care","Family & travel","Other"][index]}
        </button>)}
      </div>
      {SECTION_ORDER.filter(section => sections[section]?.length && (filter==="All" || filter===section)).map(section =>
        <section key={section} className="sf-section">
          <div className="sf-title"><h2 className="text-primary">{section}</h2><small className="text-muted-foreground">{sections[section].reduce((n,c) => n+c.topic_count,0)} topics</small></div>
          <div>
            {sections[section].map(cat => {
              const open = expanded === cat.id;
              const topics = topicLists[cat.id];
              return <div key={cat.id} className="dua-topic">
                <button className="flex w-full items-center gap-4 px-2 py-4 text-left" aria-expanded={open} onClick={() => handleToggle(cat.id)}>
                  <span className="dg-round shrink-0 bg-accent"><DynIcon name={cat.icon} size={22}/></span>
                  <span className="flex-1 font-semibold">{cat.title}
                    <small className="block font-normal text-muted-foreground">{cat.topic_count} {cat.topic_count===1 ? "topic" : "topics"}</small>
                  </span>
                  <ChevronDown size={18} className={open ? "rotate-180" : ""}/>
                </button>
                {open && <div className="pl-5 pr-2 pb-2 text-sm sm:pl-16">
                  {topics === null ? <p>Could not load topics. Reopen to retry.</p> : !topics ? <Loader2 className="animate-spin"/> :
                    topics.map(topic => <Link key={topic.id} className="flex items-center gap-2 border-t py-3 hover:underline" to={"/duas/topic/"+topic.id}>
                      {topic.title}<small className="ml-auto whitespace-nowrap text-muted-foreground">{topic.dua_count} {topic.dua_count===1 ? "dua" : "duas"}</small>
                    </Link>)}
                </div>}
              </div>;
            })}
          </div>
        </section>)}
    </div>
  );
}
