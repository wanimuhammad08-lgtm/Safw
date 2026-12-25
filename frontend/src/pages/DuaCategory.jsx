import { useState, useEffect } from "react";
import { useParams, Link, useLocation } from "react-router-dom";
import { ChevronDown, ChevronRight, List, Loader2, Search, X } from "lucide-react";
import { duas as duasApi } from "@/lib/api";
import { DuaCard } from "@/components/DuaCard";
import DuaSettings, { useDuaReading } from "@/components/DuaSettings";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { normalized } from "@/components/hadith/reader";
// Hisn al-Muslim chapterNumber and Arabic chapterTitle from Sunnah.com v1, matched by Hisn entry ID.
import chapters from "@/components/duaChapters.json";

function TopicPicker({ topics, topic }) {
  const title = chapters[topic.id] ? "Topic " + chapters[topic.id].number : "Topic";
  if (topics.length < 2) return <strong>{title}</strong>;
  return <DropdownMenu>
    <DropdownMenuTrigger aria-label={"Choose topic, " + title}>{title}<ChevronDown /></DropdownMenuTrigger>
    <DropdownMenuContent align="start" collisionPadding={12} className="dua-menu">
      {topics.map(t => <DropdownMenuItem asChild key={t.id}>
        <Link to={"/duas/topic/" + t.id} aria-current={t.id === topic.id ? "page" : undefined}>
          {t.title}
        </Link>
      </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}

function JumpToDua({ entries }) {
  return <DropdownMenu>
    <DropdownMenuTrigger className="icon" aria-label="Jump to dua" title="Jump to dua"><List /></DropdownMenuTrigger>
    <DropdownMenuContent align="end" collisionPadding={12} className="dua-menu">
      {entries.map(dua => <DropdownMenuItem key={dua.id}
        onSelect={() => document.getElementById("dua-" + dua.id)?.scrollIntoView({ block: "start" })}>
        <span>{dua.id}</span>
        <span className="truncate" lang="ar" dir="rtl">{dua.arabic}</span>
      </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}

export default function DuaCategory() {
  const { topicId } = useParams();
  const reading = useDuaReading();
  const { hash } = useLocation();
  const [topic, setTopic] = useState(null);
  const [category, setCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(null);

  useEffect(() => {
    setLoading(true);
    setCategory(null);
    setTopic(null);
    setQuery(null);
    let active = true;
    duasApi.topic(topicId).then(data => {
      if (!active) return;
      setTopic(data);
      setLoading(false);
      if (data?.category_id) return duasApi.category(data.category_id).then(cat => {
        if (active) setCategory(cat);
      });
    }).catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [topicId]);

  useEffect(() => {
    if (loading) return;
    if (hash.startsWith("#dua-")) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
  }, [loading, hash]);

  if (loading) return <Loader2 className="mx-auto my-16 animate-spin text-primary" aria-label="Loading duas"/>;
  if (!topic?.duas?.length) return <div>
    <Link to="/duas" className="underline">Back to Duas</Link>
    <p role="alert" className="mt-4">No duas available. Please check your connection and try again.</p>
  </div>;

  const topics = category?.topics || [];
  const index = topics.findIndex(t => t.id === topicId);
  const nextTopic = index >= 0 && topics[index + 1];
  const chapter = chapters[topicId];
  const term = normalized(query);
  const entries = term ? topic.duas.filter(d =>
    [d.id, d.arabic, d.translation, d.transliteration, d.evening_translation, d.evening_transliteration,
      d.reading_instruction, d.reference].some(value => normalized(value).includes(term))
  ) : topic.duas;
  const searching = query !== null;

  return <div className="safw-hadith dua-reader" style={reading.style}>
    <div className="bar">
      <nav className="crumb" aria-label="Dua navigation">
        <Link to="/duas">Duas</Link>
        <ChevronRight />
        <Link className="collectionName" to="/duas" title="Back to Duas">{category?.title || "Hisn al-Muslim"}</Link>
        <ChevronRight />
        <TopicPicker topics={topics} topic={topic} />
      </nav>
      <div className="controls">
        {entries.length > 1 && <JumpToDua entries={entries} />}
        <button className="icon" aria-label="Search this topic" title="Search this topic"
          aria-expanded={searching} onClick={() => {
            setQuery(searching ? null : "");
            window.scrollTo(0, 0);
          }}><Search /></button>
        <DuaSettings className="icon" prefs={reading.prefs} change={reading.change} />
      </div>
    </div>
    {searching && <div className="search mt-4">
      <Search />
      <input autoFocus type="search" dir="auto" aria-label="Search duas in this topic"
        placeholder="Search by text or number" value={query} onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === "Escape") setQuery(null); }} />
      <button className="icon" aria-label="Close search" onClick={() => setQuery(null)}><X /></button>
    </div>}
    <div className="title">
      <div>
        <div className="eyebrow">{category?.title || "Duas"} &nbsp; · &nbsp; {topic.duas.length} {topic.duas.length === 1 ? "dua" : "duas"}</div>
        <h1>Hisn al-Muslim</h1>
      </div>
      <div lang="ar" dir="rtl">حصن المسلم</div>
    </div>
    <div className="chapter">
      <div className="en">
        <div className="eyebrow">Topic {chapter?.number}</div>
        {topic.title}
      </div>
      {chapter && <div lang="ar" dir="rtl">{chapter.ar}</div>}
    </div>
    {!entries.length && <p className="py-8" role="status">No matching duas in this topic.</p>}
    {entries.map(dua => <DuaCard key={dua.id} dua={dua} topicTitle={topic.title}
      mobile={reading.mobile} prefs={reading.prefs} />)}
    {nextTopic && <Link className="dua-next" to={"/duas/topic/" + nextTopic.id}>
      <span><small className="block">Next topic</small>{nextTopic.title}</span><ChevronRight />
    </Link>}
  </div>;
}
