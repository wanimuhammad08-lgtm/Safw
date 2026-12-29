import ToolPage from "@/components/ToolPage";
import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ScrollText, Hand, Sparkles, Trash2 } from "lucide-react";
import { collectionNames, useBookmarks } from "@/lib/bookmarks";
import { gradeLabel, linkTo } from "@/components/hadith/reader";
import { useDuaReading } from "@/components/DuaSettings";
import { DuaCard } from "@/components/DuaCard";
import { duas } from "@/lib/api";
import { toast } from "sonner";

const tabs = [
  { key: "ayahs", label: "Ayahs", icon: BookOpen },
  { key: "hadiths", label: "Hadiths", icon: ScrollText },
  { key: "duas", label: "Duas", icon: Hand },
  { key: "answers", label: "Answers", icon: Sparkles },
];

// A saved snapshot may predate review. Resolve the ID against the current library.
function SavedDua({ item, reading, remove }) {
  const [dua, setDua] = useState();
  useEffect(() => {
    let active = true;
    if (!/^\d+$/.test(String(item.id))) {
      setDua(null);
      return;
    }
    duas.detail(item.id).then(data => {
      if (active) setDua(data);
    }).catch(() => { if (active) setDua(null); });
    return () => { active = false; };
  }, [item.id]);
  return <div className="safw-hadith dua-reader" style={reading.style}>
    <div className="flex items-center justify-between gap-3 mb-2">
      <h3 className="font-heading text-base font-semibold">{item.title}</h3>
      {!dua && <RemoveBtn onClick={() => remove("duas", item.id)} testid={`remove-dua-${item.id}`} />}
    </div>
    {dua ? <DuaCard dua={dua} mobile={reading.mobile} topicTitle={item.title} prefs={reading.prefs} />
      : <p className="text-sm text-muted-foreground">{dua === undefined ? "Loading…" : "Dua unavailable in the verified library."}</p>}
  </div>;
}

export default function Bookmarks() {
  const reading = useDuaReading();
  const { data, remove, clearAll, organizeAyah } = useBookmarks();
  const [tab, setTab] = useState("ayahs");
  const [filter,select]=useState("");
  const collections=[...new Set(data.ayahs.flatMap(collectionNames))].sort();
  const selected=collections.includes(filter)?filter:"";
  const items = tab==="ayahs" && selected ? data.ayahs.filter(a=>collectionNames(a).includes(selected)) : data[tab] || [];
  const hasAny = ["ayahs", "hadiths", "duas", "answers"].some((k) => (data[k] || []).length > 0);
  const {user} = useAuth();
  const active = tabs.find(t=>t.key===tab);

  return (
    <ToolPage title="Bookmarks" eyebrow="Your space" actions={hasAny && <button data-testid="clear-bookmarks" aria-label="Clear all bookmarks" className="dg-round cream"
      onClick={()=>{if(window.confirm("Clear all bookmarks on this device?")) {clearAll();toast.success("Bookmarks cleared");}}}><Trash2 size={17}/></button>}>
      <div className="tool-switch">
        {tabs.map(t=><button key={t.key} data-testid={"bookmark-tab-"+t.key} aria-pressed={tab===t.key} onClick={()=>setTab(t.key)}>
          {t.label} {!!data[t.key]?.length && <small>{data[t.key].length}</small>}
        </button>)}
      </div>
      {!user && <p className="sf-hint mb-4"><Link className="font-semibold text-primary" to="/more/profile">Sign in</Link> to sync your bookmarks across devices.</p>}
      {tab==="ayahs" && <Link className="dg-textlink mb-4 inline-flex" to="/quran/practice?tab=highlights">Personal highlights →</Link>}
      {tab==="ayahs" && collections.length>0 && <label className="mb-4 flex items-center gap-3 text-sm">
        Collection
        <select className="rounded-lg bg-primary/5 px-3 py-2 min-w-0" value={selected} onChange={e=>select(e.target.value)}>
          <option value="">All saved ayahs</option>
          {collections.map(name=><option key={name}>{name}</option>)}
        </select>
      </label>}
      {items.length===0 ? (
        <div className="tool-card text-center">
          <active.icon className="mx-auto my-3 text-primary" size={30}/>
          <h2 className="font-semibold">No saved {active.label.toLowerCase()} yet</h2>
          <p className="sf-hint mb-5 mt-1">Tap the bookmark icon to keep a favorite here.</p>
          <Link to={{ayahs:"/quran",hadiths:"/hadith",duas:"/duas",answers:"/ask"}[tab]} className="tool-action">
            {{ayahs:"Read Quran",hadiths:"Explore Hadith",duas:"Browse duas",answers:"Ask AI"}[tab]}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {tab === "ayahs" && items.map((a) => (
            <div key={a.id} className="tool-card">
              <div className="flex items-center justify-between">
                <Link to={`/quran/${a.surah}#ayah=${a.ayah}`} className="text-xs font-semibold text-primary">
                  {a.surah_name} ({a.surah}:{a.ayah})
                </Link>
                <RemoveBtn onClick={() => remove("ayahs", a.id)} testid={`remove-ayah-${a.id}`} />
              </div>
              <p dir="rtl" className="mt-3 text-right font-arabic text-2xl leading-[2.2]">{a.arabic}</p>
              <p className="mt-2 text-sm text-muted-foreground">{a.translation}</p>
              <Organize item={a} names={collections} toggle={organizeAyah}/>
            </div>
          ))}
          {tab === "hadiths" && items.map((h) => {
            const grade = h.source === "sunnah-api" ? gradeLabel(h) : "";
            return (
              <div key={h.id} className="tool-card">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Link className="font-semibold underline" to={linkTo(h)}>{h.collection_name || h.collection} {h.standard_number || h.number}</Link>
                  {grade && <span className="text-muted-foreground">{grade}</span>}
                  <RemoveBtn className="ml-auto" onClick={() => remove("hadiths", h.id)} testid={`remove-hadith-${h.id}`} />
                </div>
                {h.english ? <p className="mt-3 text-sm">{h.english}</p> : (
                  <p className="mt-3 text-right font-arabic text-2xl" dir="rtl" lang="ar">{h.arabic}</p>
                )}
              </div>
            );
          })}
          {tab === "duas" && items.map((d) => (
            <SavedDua key={d.id} item={d} reading={reading} remove={remove} />
          ))}
          {tab === "answers" && items.map((a) => (
            <div key={a.id} className="tool-card">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-primary">{new Date(a.created_at).toLocaleString()}</p>
                <RemoveBtn onClick={() => remove("answers", a.id)} testid={`remove-answer-${a.id}`} />
              </div>
              <p className="mt-2 text-sm font-medium">{a.question}</p>
              <p className="mt-2 text-sm text-muted-foreground">{a.answer}</p>
            </div>
          ))}
        </div>
      )}
    </ToolPage>
  );
}

const RemoveBtn = ({ onClick, testid, className = "" }) => (
  <button
    data-testid={testid}
    onClick={onClick}
    className={`inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-xs hover:bg-destructive/10 hover:text-destructive ${className}`}
  >
    <Trash2 className="h-3 w-3" /> Remove
  </button>
);

function Organize({item,names,toggle}) {
  const [input,edit]=useState("");
  const chosen=collectionNames(item);
  function apply(name) {
    if (!toggle(item.id,name)) toast.error("Choose up to 24 collections per ayah.");
    else edit("");
  }
  return <details className="mt-3 text-sm text-primary">
    <summary className="cursor-pointer py-2 break-words">{chosen.length?chosen.join(" · "):"Add to collection"}</summary>
    <div className="flex flex-wrap gap-2">
      {names.map(name=><button key={name} aria-pressed={chosen.includes(name)}
        className="rounded-full px-3 py-2 break-all border aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        onClick={()=>apply(name)}>{name}</button>)}
    </div>
    <form className="mt-2 flex gap-2" onSubmit={e=>{
      e.preventDefault();
      const name=input.trim().replace(/\s+/g," ");
      if (name && !chosen.includes(name)) apply(name);
    }}>
      <input value={input} className="rounded-lg bg-primary/5 p-2 min-w-0 grow" maxLength={48}
        placeholder="New collection" aria-label={"Collection for "+item.id} onChange={e=>edit(e.target.value)}/>
      <button className="px-3 py-2 font-semibold" disabled={!input.trim() || chosen.includes(input.trim())}>Add</button>
    </form>
  </details>;
}
