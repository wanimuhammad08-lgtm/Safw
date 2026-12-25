import { memo } from "react";
import { BookText, Bookmark, Copy, ExternalLink, Share2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { chainParts, gradeLabel, inBook, normalized, reference } from "./reader";
import ReaderEntryHeader from "../ReaderEntryHeader";

export function Chapter({ item }) {
  if (!item.chapter_title && !item.chapter_title_ar && !item.chapter_number) return null;
  return (
    <div className="chapter">
      <div className="en">
        <div className="eyebrow">Chapter {item.chapter_number}</div>
        {item.chapter_title}
      </div>
      <div lang="ar" dir="rtl">
        {item.chapter_title_ar}
      </div>
    </div>
  );
}

function English({ text }) {
  const lead = text.match(/^([^:\n]{1,150}:)(?:\s|$)/);
  if (!lead) return text;
  return (
    <>
      <b>{lead[1]}</b>
      {text.slice(lead[1].length)}
    </>
  );
}

export const Entry = memo(function Entry({ item, saved, toggle, open }) {
  const grade = gradeLabel(item);
  const good = /^sahih\b/.test(normalized(grade));
  async function copy(link) {
    const text = link
      ? item.source_url
      : [item.english, item.arabic, reference(item), inBook(item), grade, item.source_url]
          .filter(Boolean)
          .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success(link ? "Source link copied" : "Hadith and reference copied");
    } catch {
      open({ kind: "copy", text });
    }
  }
  function save() {
    try {
      toggle("hadiths", item);
      toast.success(saved ? "Removed bookmark" : "Hadith saved");
    } catch {
      toast.error("Could not change this bookmark.");
    }
  }
  return (
    <article data-testid={"hadith-" + item.id} data-position={item.position}>
      <ReaderEntryHeader title={reference(item)}>
        <button className="icon" aria-label="Copy hadith" title="Copy hadith" onClick={() => copy(false)}>
          <Copy />
        </button>
        <button
          className="icon"
          aria-label="Copy source link"
          title="Copy source link"
          onClick={() => copy(true)}
        >
          <Share2 />
        </button>
        <button
          className="icon"
          aria-label={"Bookmark " + reference(item)}
          aria-pressed={saved}
          data-testid={"bookmark-hadith-" + item.id}
          onClick={save}
        >
          <Bookmark />
        </button>
      </ReaderEntryHeader>
      <div className={item.english ? "pair" : "pair arabic-only"}>
        {item.english ? (
          <div className="english" lang="en">
            <English text={item.english} />
          </div>
        ) : (
          <p className="notice" lang="en">English translation unavailable from Sunnah.com.</p>
        )}
        <div className="arabic" lang="ar" dir="rtl">
          {chainParts(item.arabic).map((part, i) =>
            i % 2 ? (
              <span className="name" key={i}>
                {part}
              </span>
            ) : (
              part
            ),
          )}
        </div>
      </div>
      <div className="meta">
        <div className="ref">
          {grade ? (
            <>
              <button
                className={good ? "grade" : "grade other"}
                title="Source and grading"
                onClick={() => open({ kind: "source", item })}
              >
                {good ? <ShieldCheck /> : <BookText />}
                <bdi>{grade}</bdi>
              </button>
              <span>{inBook(item)}</span>
            </>
          ) : (
            <button title="Source details" onClick={() => open({ kind: "source", item })}>
              {inBook(item)}
            </button>
          )}
        </div>
        <a href={item.source_url} rel="noreferrer" target="_blank">
          Sunnah.com <ExternalLink />
        </a>
      </div>
    </article>
  );
});
