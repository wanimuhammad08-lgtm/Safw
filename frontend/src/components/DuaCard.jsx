import { useState, useEffect, useRef } from "react";
import { Copy, Share2, Play, Pause, Check, ShieldCheck, ExternalLink, ChevronDown, Bookmark, BookmarkCheck } from "lucide-react";
import { toast } from "sonner";
import { useBookmarks } from "@/lib/bookmarks";
import ReaderEntryHeader from "./ReaderEntryHeader";
import "./hadith/hadith.css";
import "./duaReader.css";

function DuaText({ dua, prefs, mobile }) {
  const translation = prefs.showTranslation && dua.translation?.trim();
  const latin = prefs.showTransliteration && dua.transliteration?.trim();
  const label = [translation && "translation", latin && "transliteration"].filter(Boolean).join(" and ");
  const arabic = <p className="arabic dua-arabic" lang="ar" dir="rtl">{dua.arabic}</p>;
  if (!label) return <div className="pair arabic-only">{arabic}</div>;

  const sections = <>
    {translation && <div className="dua-section">
      {mobile && <h3>Translation</h3>}
      {dua.guidance && <b>Guidance</b>}
      {dua.reading_instruction && <b>{dua.reading_instruction}</b>}
      <p className="dua-translation" dir="auto">{dua.translation}</p>
      {dua.evening_translation && <>
        <h3 className="mt-3">Evening wording</h3>
        <p className="dua-translation" dir="auto">{dua.evening_translation}</p>
      </>}
    </div>}
    {latin && <div className="dua-section">
      <h3>Transliteration</h3>
      <p className="dua-latin" dir="auto">{dua.transliteration}</p>
      {dua.evening_transliteration && <>
        <h3 className="mt-3">Evening wording</h3>
        <p className="dua-latin" dir="auto">{dua.evening_transliteration}</p>
      </>}
    </div>}
  </>;

  return mobile ? (
    <div className="pair">
      {arabic}
      <details className="english" open={prefs.expandAll}>
        <summary aria-label={`Toggle ${label} for dua ${dua.id}`} title={`Toggle ${label}`}>
          <ChevronDown aria-hidden="true" />
        </summary>
        {sections}
      </details>
    </div>
  ) : (
    <div className="pair">
      <div className="english" lang="en">{sections}</div>
      {arabic}
    </div>
  );
}

export const DuaCard = ({ dua, topicTitle, mobile, prefs }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioErr, setAudioErr] = useState(false);
  const [copied, setCopied] = useState(false);
  const audioRef = useRef(null);
  const instanceId = useRef(Math.random().toString()).current;
  const { toggle, isBookmarked } = useBookmarks();
  const saved = isBookmarked("duas", dua.id);

  /* ── Audio Manager ── */
  useEffect(() => {
    const handleGlobalStop = (e) => {
      // Pause and reset state if the event was fired by a different instance
      if (e.detail !== instanceId && audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    };
    window.addEventListener("stop-all-dua-audio", handleGlobalStop);
    return () => window.removeEventListener("stop-all-dua-audio", handleGlobalStop);
  }, [instanceId]);

  /* ── Audio ── */
  useEffect(() => {
    if (!dua.audio) return;
    const a = new Audio();
    a.preload = "none";
    a.src = dua.audio;
    a.onended = () => setIsPlaying(false);
    a.onerror = () => { setAudioErr(true); setIsPlaying(false); };
    audioRef.current = a;
    return () => { a.pause(); audioRef.current = null; };
  }, [dua.audio]);

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a || audioErr) { toast.error("Audio unavailable"); return; }
    
    if (isPlaying) { 
      a.pause(); 
      setIsPlaying(false); 
    } else { 
      // Tell all other components to stop their audio
      window.dispatchEvent(new CustomEvent("stop-all-dua-audio", { detail: instanceId }));
      
      a.play().catch(() => { setAudioErr(true); setIsPlaying(false); }); 
      setIsPlaying(true); 
    }
  };

  const grade = [dua.grade, dua.grade_authority].filter(Boolean).join(" · ");
  const text = [
    dua.arabic, dua.reading_instruction, dua.transliteration, dua.translation,
    dua.evening_translation && "Evening wording", dua.evening_transliteration, dua.evening_translation,
    dua.reference, grade && "Grade " + grade, dua.source_url,
    dua.reading_url !== dua.source_url && dua.reading_url,
  ].filter(Boolean).join("\n\n");
  async function copy() {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const field=document.createElement("textarea");
        field.value=text;
        field.style.cssText="position:fixed;top:0;opacity:0";
        document.body.appendChild(field);
        try {field.select();if (!document.execCommand("copy")) throw Error();}
        finally {field.remove();}
      }
      setCopied(true);
      setTimeout(()=>setCopied(false),1800);
      toast.success("Dua copied");
    } catch {toast.error("Select the text and copy it from your browser.");}
  }
  async function share() {
    if(!navigator.share)return copy();
    try {await navigator.share({title:topicTitle,text});}
    catch(error){if(error.name!=="AbortError")await copy();}
  }
  function bookmark() {
    toggle("duas",{id:dua.id,title:topicTitle,arabic:dua.arabic,translation:dua.translation,transliteration:dua.transliteration,reference:dua.reference});
    toast.success(saved?"Bookmark removed":"Dua saved");
  }
  return <article id={"dua-"+dua.id} className="dua-entry" data-dua-id={dua.id}>
    <ReaderEntryHeader title={dua.reading_url && dua.reading_url !== dua.source_url
      ? <a href={dua.reading_url} target="_blank" rel="noreferrer" title="Read the Hisn al-Muslim source">Hisn al-Muslim {dua.id}</a>
      : "Hisn al-Muslim " + dua.id}>
      {dua.audio && <button className="icon" onClick={togglePlay} disabled={audioErr}
        aria-label={isPlaying ? "Pause audio" : "Play audio"} title={isPlaying ? "Pause audio" : "Play audio"}>
        {isPlaying ? <Pause/> : <Play/>}
      </button>}
      <button className="icon" onClick={copy} aria-label="Copy dua" title="Copy dua">{copied?<Check/>:<Copy/>}</button>
      <button className="icon" onClick={share} aria-label="Share dua" title="Share dua"><Share2/></button>
      <button className="icon" onClick={bookmark} aria-label="Bookmark dua" aria-pressed={saved}
        title={saved ? "Remove bookmark" : "Bookmark dua"}>{saved?<BookmarkCheck/>:<Bookmark/>}</button>
    </ReaderEntryHeader>
    {dua.repeat>1 && !dua.partial_repeat && <p className="dua-repeat">Repeat {dua.repeat}×</p>}
    <DuaText dua={dua} prefs={prefs} mobile={mobile} />
    {dua.reference && dua.grade && <footer className="meta">
      <div className="ref">
        <span className={dua.grade === "Sahih" ? "grade" : "grade other"} title={grade}>
          <ShieldCheck aria-hidden="true" />
          Grade
          <strong>{dua.grade}</strong>
        </span>
        {dua.grade_authority && !dua.reference.startsWith(dua.grade_authority) && <span>{dua.grade_authority}</span>}
      </div>
      <a href={dua.source_url} target="_blank" rel="noreferrer" aria-label={"Supporting source: " + dua.reference}>
        {dua.reference} <ExternalLink aria-hidden="true" />
      </a>
      {dua.other_grading && <span className="basis-full">{dua.other_grading}</span>}
    </footer>}
  </article>;
};
