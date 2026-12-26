import { LibraryHeader } from "@/components/LibraryHeader";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BookMarked, BookOpen, BookText, ChevronRight, Search } from "lucide-react";
import { hadith } from "@/lib/api";
import { trackEvent } from "@/lib/analytics";
import {
  PROGRESS,
  bookLabel,
  countLabel,
  filterBooks,
  gradeLabel,
  href,
  inBook,
  linkTo,
  normalized,
  range,
  reference,
  searchParams,
  stored,
} from "./reader";

export function SearchBox({ label, value, onChange, ...props }) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        maxLength={180}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </label>
  );
}

export function Status({ failed, retry, children }) {
  return (
    <div className="notice" role="status">
      {failed ? (
        <>
          <p>Couldn’t load this from Sunnah.com.</p>
          <button className="link" onClick={retry}>
            Try again
          </button>
        </>
      ) : (
        children || "Loading…"
      )}
    </div>
  );
}

export function BookLinks({ collection, books, query, current }) {
  const list = filterBooks(books, query);
  if (!list.length) return <Status>No matching books.</Status>;
  return list.map((b) => (
    <Link
      key={b.number}
      to={href(collection.slug, b.number)}
      data-testid={"hadith-chapter-" + b.number}
      className={b.number === current ? "col selected" : "col"}
    >
      <span className="num">{b.number === "introduction" ? <BookText /> : b.number}</span>
      <span className="txt">
        <b>{b.title}</b>
        <small>{range(b)}</small>
      </span>
      <span lang="ar" dir="rtl">
        {b.title_ar}
      </span>
      <ChevronRight />
    </Link>
  ));
}

function Continue({ item }) {
  if (!item) return null;
  return (
    <Link to={linkTo(item)} className="resume">
      <BookMarked />
      <div>
        <div className="eyebrow">Continue reading</div>
        <strong>{reference(item)}</strong>
        <small>
          {bookLabel(item.book_number)}
          {item.chapter_number && " · Chapter " + item.chapter_number}
        </small>
      </div>
      <ChevronRight />
    </Link>
  );
}

function Heading({ name, arabic }) {
  return (
    <div className="title">
      <h1>{name}</h1>
      <div lang="ar" dir="rtl">
        {arabic}
      </div>
    </div>
  );
}

export function Collection({ collection, books }) {
  const [q, setQ] = useState("");
  const last = stored(PROGRESS);
  useEffect(() => {
    trackEvent("hadith_opened");
  }, [collection.slug]);
  return (
    <div className="library">
      <Link to="/hadith" className="link" data-testid="hadith-back">
        <ArrowLeft />
        All collections
      </Link>
      <Heading name={collection.name} arabic={collection.name_ar} />
      <SearchBox label="Find a book or hadith number" value={q} onChange={setQ} />
      {!q && last?.collection === collection.slug && <Continue item={last} />}
      <div className="line">
        <h2>Books</h2>
        <span>{countLabel(books.length)}</span>
      </div>
      <BookLinks
        collection={collection}
        books={books}
        query={q}
        current={last?.collection === collection.slug ? last.book_number : null}
      />
    </div>
  );
}

export function Results({ q, book, volume }) {
  const [state, setState] = useState({ results: [] });
  const [page, setPage] = useState(1);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(
      () => {
        hadith
          .searchV2({ q, book, book_number: volume, page, per_page: 20 })
          .then((data) => {
            if (!ignore && page === 1 && q?.trim()) {
              trackEvent(data.total ? "hadith_search_hit" : "hadith_search_empty");
            }
            if (!ignore) setState((prev) => ({ ...data, results: [...prev.results, ...data.results] }));
          })
          .catch(() => {
            if (!ignore) setState((prev) => ({ ...prev, error: true }));
          });
      },
      page === 1 ? 300 : 0,
    );
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [q, book, volume, page, attempt]);
  return (
    <>
      {state.total > 0 && (
        <div className="line">
          <h2>Hadith</h2>
          <span>
            {state.total} {state.total === 1 ? "match" : "matches"}
          </span>
        </div>
      )}
      {state.results.map((a) => (
        <Link to={linkTo(a)} key={a.id} className="col">
          <div className="txt">
            <b>{reference(a)}</b>
            <small>{[inBook(a), gradeLabel(a)].filter(Boolean).join(" · ")}</small>
            <span className="excerpt" dir="auto">
              {/[\u0600-\u06ff]/.test(q) ? a.arabic : a.english || a.arabic}
            </span>
          </div>
          <ChevronRight />
        </Link>
      ))}
      {state.error ? (
        <Status
          failed
          retry={() => {
            setState({ ...state, error: false });
            retry((n) => n + 1);
          }}
        />
      ) : state.page !== page ? (
        <Status>Searching…</Status>
      ) : !state.total ? (
        <Status>No hadith matched this search.</Status>
      ) : (
        state.page < state.total_pages && (
          <button className="link" onClick={() => setPage(page + 1)}>
            Show more results
          </button>
        )
      )}
    </>
  );
}

const primary = ["bukhari", "muslim", "nasai", "abudawud", "tirmidhi", "ibnmajah", "ahmad"];
const other = ["adab", "shamail"];
function collectionCount(n) {
  return n === 1 ? "1 collection" : n + " collections";
}
function category(c) {
  return primary.includes(c.slug) ? 0 : other.includes(c.slug) ? 1 : 2;
}

export function Library({ catalog, initialQuery }) {
  const [open, setOpen] = useState(Boolean(initialQuery));
  const [value, setValue] = useState(initialQuery);
  const q = value.trim();
  const last = stored(PROGRESS);
  const filtered = catalog.filter((c) =>
    normalized([c.slug, c.name, c.name_ar].join(" ")).includes(normalized(q)),
  );
  const search = searchParams(q, catalog);
  return (
    <div className="library">
      <LibraryHeader title="Hadith" arabic="الحديث" searching={open} onSearch={() => {
        setOpen(value => !value);
        setValue("");
      }} />
      {open && <SearchBox autoFocus
        label="Search by name, text or number"
        data-testid="hadith-global-search"
        value={value}
        onChange={setValue}
      />}
      {!q && catalog.some((c) => c.slug === last?.collection) && <Continue item={last} />}
      {(q ? ["Collections"] : ["Collections", "Other primary collections", "Selections"]).map(
        (heading, index) => {
          const group = filtered.filter((c) => q || category(c) === index);
          return (
            group.length > 0 && (
              <section key={heading}>
                <div className="line">
                  <h2>{heading}</h2>
                  <span>{collectionCount(index === 0 ? filtered.length : group.length)}</span>
                </div>
                {group.map((c) => (
                  <Link
                    key={c.slug}
                    to={href(c.slug)}
                    className="col"
                    data-testid={"hadith-book-card-" + c.slug}
                  >
                    <span className="num">
                      <BookOpen />
                    </span>
                    <span className="txt">
                      <b>{c.name}</b>
                      <small>{c.book_count ? countLabel(c.book_count) : c.count + " entries"}</small>
                    </span>
                    <span lang="ar" dir="rtl">
                      {c.name_ar}
                    </span>
                    <ChevronRight />
                  </Link>
                ))}
              </section>
            )
          );
        },
      )}
      {(q.length >= 2 || /^\d$/.test(normalized(q))) && <Results key={q} {...search} />}
    </div>
  );
}
