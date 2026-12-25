import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  List,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { hadith } from "@/lib/api";
import { useBookmarks } from "@/lib/bookmarks";
import { Chapter, Entry } from "./Entry";
import { Panel } from "./Panel";
import { Status } from "./Library";
import {
  PAGE_SIZE,
  PROGRESS,
  SETTINGS,
  bookLabel,
  chapterKey,
  href,
  preferences,
  range,
  remember,
} from "./reader";

function useBook(slug, number, start) {
  const [request, setRequest] = useState({ page: Math.ceil(start / PAGE_SIZE) });
  const [failed, setFailed] = useState(false);
  const [data, setData] = useState({ rows: [], chapters: [], total: 0 });
  const [first, setFirst] = useState(start);
  useEffect(() => {
    if (!request) return;
    let active = true;
    hadith
      .chapter(slug, number, { page: request.page, per_page: PAGE_SIZE })
      .then((result) => {
        if (!active) return;
        const offset = (request.page - 1) * PAGE_SIZE;
        if (
          !result.results.length ||
          result.results.some(
            (a, i) =>
              a.source !== "sunnah-api" ||
              a.collection !== slug ||
              a.book_number !== number ||
              a.position !== offset + i + 1,
          )
        ) {
          throw new Error("Inconsistent book page");
        }
        setData((prev) => ({
          rows: request.before ? [...result.results, ...prev.rows] : [...prev.rows, ...result.results],
          chapters: result.sections,
          total: result.total,
        }));
        if (request.before) setFirst(offset + 1);
        setRequest(null);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [slug, number, request]);
  const last = data.rows.at(-1)?.position || 0;
  function previous() {
    if (first > data.rows[0].position) setFirst(data.rows[0].position);
    else setRequest({ page: Math.ceil((first - 1) / PAGE_SIZE), before: true });
  }
  function retry() {
    setFailed(false);
    setRequest({ ...request });
  }
  return { ...data, first, last, previous, failed, retry, loading: !!request, setRequest };
}

// Track the first visible entry without re-rendering the library on scroll.
function useReadingPosition(bar, list, rows, prefs) {
  const anchor = useRef(null);
  useLayoutEffect(() => {
    if (!rows.length) return;
    const nodes = list.current.querySelectorAll("article");
    const top = () => bar.current.getBoundingClientRect().bottom + 10;
    if (anchor.current) {
      const { node, y } = anchor.current;
      if (node.isConnected) window.scrollBy(0, node.getBoundingClientRect().top - y);
      anchor.current = null;
    }
    let frame = 0,
      last;
    function track() {
      frame = 0;
      const y = top();
      let low = 0,
        high = nodes.length - 1;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (nodes[mid].getBoundingClientRect().bottom <= y) low = mid + 1;
        else high = mid;
      }
      const a = rows[low];
      if (a && last !== a.id) {
        last = a.id;
        const { collection, collection_name, book_number, position, standard_number, chapter_number } = a;
        remember(PROGRESS, {
          collection,
          collection_name,
          book_number,
          position,
          standard_number,
          chapter_number,
        });
      }
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(track);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, [bar, list, rows, prefs]);
  return () => {
    const y = bar.current.getBoundingClientRect().bottom;
    const node = Array.from(list.current.querySelectorAll("article")).find(
      (el) => el.getBoundingClientRect().bottom > y,
    );
    if (node) anchor.current = { node, y: node.getBoundingClientRect().top };
  };
}

export default function Reader({ collection, books, volume, start }) {
  const { slug } = collection;
  const { number } = volume;
  const [prefs, setPrefs] = useState(preferences);
  const [panel, open] = useState(null);
  const bar = useRef(null),
    list = useRef(null),
    end = useRef(null);
  const { isBookmarked, toggle } = useBookmarks();
  const { rows, first, last, chapters, total, loading, failed, previous, retry, setRequest } = useBook(
    slug,
    number,
    start,
  );
  const visible = useMemo(() => rows.slice(first - (rows[0]?.position || first)), [rows, first]);
  const capture = useReadingPosition(bar, list, visible, prefs);
  const next = books[books.indexOf(volume) + 1];
  const hasMore = last < total;
  const nextPage = 1 + Math.floor(last / PAGE_SIZE);
  useEffect(() => {
    if (loading || !hasMore || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setRequest({ page: nextPage });
      },
      { rootMargin: "650px 0px" },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [hasMore, loading, nextPage, setRequest]);

  function change(value) {
    capture();
    setPrefs(value);
    remember(SETTINGS, value);
  }
  return (
    <div className="reader" style={{ "--en": prefs.en + "px", "--ar": prefs.ar + "px" }}>
      <div className="bar" ref={bar}>
        <div className="crumb">
          <Link to="/hadith">Hadith</Link>
          <ChevronRight />
          <Link className="collectionName" to={href(slug)}>
            {collection.name}
          </Link>
          <ChevronRight />
          <button onClick={() => open({ kind: "books" })}>
            {bookLabel(number)}
            <ChevronDown />
          </button>
        </div>
        <div className="controls">
          {chapters.length > 0 && (
            <button
              className="icon"
              aria-label="Browse chapters"
              title="Browse chapters"
              onClick={() => open({ kind: "chapters" })}
            >
              <List />
            </button>
          )}
          <button
            className="icon"
            aria-label="Search this book"
            title="Search this book"
            onClick={() => open({ kind: "search" })}
          >
            <Search />
          </button>
          <button
            className="icon"
            aria-label="Reading settings"
            title="Reading settings"
            onClick={() => open({ kind: "settings" })}
          >
            <SlidersHorizontal />
          </button>
        </div>
      </div>
      <div className="title">
        <div>
          <div className="eyebrow">
            {bookLabel(number)} &nbsp; · &nbsp; {range(volume)}
          </div>
          <h1>{volume.title}</h1>
        </div>
        <div lang="ar" dir="rtl">
          {volume.title_ar}
        </div>
      </div>
      {first > 1 && !!rows.length && (
        <div className="row earlier">
          <Link to={href(slug, number)} className="link">
            Read from start
          </Link>
          <button
            className="link"
            disabled={loading}
            onClick={() => {
              capture();
              previous();
            }}
          >
            Earlier entries <ChevronUp />
          </button>
        </div>
      )}
      <section ref={list} data-mode={prefs.mode}>
        {visible.map((item, i) => (
          <Fragment key={item.id}>
            {(!i || chapterKey(item) !== chapterKey(visible[i - 1])) && <Chapter item={item} />}
            <Entry item={item} saved={isBookmarked("hadiths", item.id)} toggle={toggle} open={open} />
          </Fragment>
        ))}
      </section>
      <div className="row end" ref={end}>
        {loading ? (
          <Status failed={failed} retry={retry} />
        ) : hasMore ? (
          <>
            <button className="link" onClick={() => setRequest({ page: nextPage })}>
              Load more <ChevronDown />
            </button>
            <small>
              {last} of {total}
            </small>
          </>
        ) : (
          <>
            <Link className="link" to={href(slug)}>
              <ArrowLeft />
              All books
            </Link>
            <Link className="link" to={next ? href(slug, next.number) : "/hadith"}>
              {next ? "Next book" : "All collections"}
              <ArrowRight />
            </Link>
          </>
        )}
      </div>
      {panel && (
        <Panel {...{ panel, collection, books, volume, chapters, prefs, change }} close={() => open(null)} />
      )}
    </div>
  );
}
