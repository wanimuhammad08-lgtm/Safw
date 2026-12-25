import { useState } from "react";
import { Link } from "react-router-dom";
import { Root, Portal, Overlay, Content, Title, Close } from "@radix-ui/react-dialog";
import { ExternalLink, X } from "lucide-react";
import TextSizeControl from "../TextSizeControl";
import { BookLinks, Results, SearchBox, Status } from "./Library";
import { href, inBook, normalized, reference, sourceGrades } from "./reader";

const titles = {
  settings: "Reading settings",
  chapters: "Chapters",
  search: "Search this book",
  books: "Choose a book",
  source: "Source and grading",
  copy: "Copy manually",
};

function Settings({ prefs, change }) {
  return (
    <>
      <h3>Reading language</h3>
      <div className="modes" role="group" aria-label="Reading language">
        {["Both", "English", "Arabic"].map((mode) => (
          <button key={mode} aria-pressed={prefs.mode === mode} onClick={() => change({ ...prefs, mode })}>
            {mode}
          </button>
        ))}
      </div>
      {[
        ["English", "en", 15, 28],
        ["Arabic", "ar", 18, 38],
      ].map(([label, key, min, max]) => (
        <TextSizeControl key={key} label={label} value={prefs[key]} min={min} max={max}
          onChange={(value) => change({ ...prefs, [key]: value })} />
      ))}
      <div className="row">
        <button className="link" onClick={() => change({ ...prefs, en: 17, ar: 23 })}>
          Reset sizes
        </button>
        <Close className="primary">Done</Close>
      </div>
    </>
  );
}

function Source({ item, volume, grades }) {
  return (
    <>
      <p>
        <strong>{reference(item)}</strong>
        <br />
        {volume.title}
        <br />
        {inBook(item)}
      </p>
      {grades.map((g, i) => (
        <div key={i} className="step">
          <bdi lang={g.lang}>{g.grade.replace(/[\r\n]+/g, "\n")}</bdi>
          {g.graded_by && <bdi lang={g.lang}>{g.graded_by}</bdi>}
        </div>
      ))}
      <p>
        Sunnah.com API {item.version} · Checked {item.checked}
        <br />
        English URN {item.english_urn || "unavailable"} · Arabic URN {item.arabic_urn || "unavailable"}
      </p>
      <a className="link" target="_blank" href={item.source_url} rel="noreferrer">
        View on Sunnah.com <ExternalLink />
      </a>
    </>
  );
}

export function Panel({ panel, close, collection, books, volume, chapters, prefs, change }) {
  const [q, setQ] = useState("");
  const { kind } = panel;
  const grades = kind === "source" ? sourceGrades(panel.item) : [];
  const matches = chapters.filter((c) =>
    normalized([c.number, c.title, c.title_ar].join(" ")).includes(normalized(q)),
  );
  return (
    <Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Portal>
        <Overlay className="hadith-shade" />
        <Content aria-describedby={undefined} className="safw-hadith hadith-modal">
          <div className="row">
            <Title>{kind === "source" && !grades.length ? "Source details" : titles[kind]}</Title>
            <Close className="icon" aria-label="Close">
              <X />
            </Close>
          </div>
          {kind === "settings" && <Settings prefs={prefs} change={change} />}
          {kind === "source" && <Source item={panel.item} volume={volume} grades={grades} />}
          {kind === "copy" && <p className="copyText">{panel.text}</p>}
          {kind === "books" && (
            <>
              <SearchBox label="Find a book" value={q} onChange={setQ} />
              <BookLinks collection={collection} books={books} current={volume.number} query={q} />
            </>
          )}
          {kind === "chapters" && (
            <>
              <SearchBox label="Find a chapter" value={q} onChange={setQ} />
              {matches.length ? (
                matches.map((c) => (
                  <Link
                    to={href(collection.slug, volume.number, c.first)}
                    key={c.first}
                    className="col"
                    onClick={close}
                  >
                    <span className="txt">
                      <small>
                        Chapter {c.number} · Entry {c.first}
                      </small>
                      <b>{c.title}</b>
                      {c.title_ar && c.title_ar !== c.title && (
                        <span dir="rtl" lang="ar">
                          {c.title_ar}
                        </span>
                      )}
                    </span>
                  </Link>
                ))
              ) : (
                <Status>No matching chapters.</Status>
              )}
            </>
          )}
          {kind === "search" && (
            <>
              <SearchBox label="Text or hadith number" value={q} onChange={setQ} />
              {q.trim() && <Results key={q} q={q.trim()} book={collection.slug} volume={volume.number} />}
            </>
          )}
        </Content>
      </Portal>
    </Root>
  );
}
