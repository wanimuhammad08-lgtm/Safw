import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { hadith } from "@/lib/api";
import { Collection, Library, Results, Status } from "@/components/hadith/Library";
import Reader from "@/components/hadith/Reader.jsx";
import { href, linkTo } from "@/components/hadith/reader";
import "@/components/hadith/hadith.css";

function NotFound() {
  return (
    <Status>
      This reference is unavailable from Sunnah.com.{" "}
      <Link to="/hadith" className="link">
        All collections
      </Link>
    </Status>
  );
}

// Preserve legacy links from Ask and bookmarks, but never accept text from a URL.
function Legacy({ slug, number }) {
  const [state, set] = useState({});
  useEffect(() => {
    let active = true;
    hadith
      .detail(slug, number)
      .then((item) => {
        if (active) set({ item });
      })
      .catch((e) => {
        if (active) set({ status: e.response?.status || 503 });
      });
    return () => {
      active = false;
    };
  }, [slug, number]);
  if (state.status === 409)
    return (
      <div className="library">
        <Link className="link" to={href(slug)}>
          All books
        </Link>
        <Status>Several entries share this number. Choose a reference below.</Status>
        <Results book={slug} q={number} />
      </div>
    );
  if (state.status || (state.item && !state.item.position)) return <NotFound />;
  return state.item ? <Navigate replace to={linkTo(state.item)} /> : <Status />;
}

function Browse({ collection, number, start, locationKey }) {
  const [state, set] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    hadith
      .chapters(collection.slug)
      .then(({ chapters }) => {
        if (active) set({ books: chapters });
      })
      .catch(() => {
        if (active) set({ error: true });
      });
    return () => {
      active = false;
    };
  }, [collection.slug, attempt]);
  if (!state.books)
    return (
      <Status
        failed={state.error}
        retry={() => {
          set({});
          retry((n) => n + 1);
        }}
      />
    );
  if (!number) return <Collection collection={collection} books={state.books} />;
  const volume = state.books.find((b) => b.number === number);
  if (!volume || !Number.isInteger(start) || start < 1 || start > volume.count) return <NotFound />;
  return (
    <Reader key={locationKey} collection={collection} books={state.books} volume={volume} start={start} />
  );
}

export default function Hadith() {
  const [params] = useSearchParams();
  const { key } = useLocation();
  const [state, set] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
  useEffect(() => {
    let active = true;
    hadith
      .books()
      .then(({ books }) => {
        if (active) set({ catalog: books.filter((c) => c.source === "sunnah-api") });
      })
      .catch(() => {
        if (active) set({ error: true });
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const legacy = params.get("book");
  const slug = params.get("collection") || (legacy === "abudawood" ? "abudawud" : legacy);
  const collection = state.catalog?.find((c) => c.slug === slug);
  let view;
  if (!state.catalog?.length)
    view = (
      <Status
        failed={state.error || !!state.catalog}
        retry={() => {
          set({});
          retry((n) => n + 1);
        }}
      />
    );
  else if (!slug) view = <Library key={key} catalog={state.catalog} initialQuery={params.get("q") || ""} />;
  else if (!collection) view = <NotFound />;
  else if (params.has("number")) view = <Legacy key={key} slug={slug} number={params.get("number")} />;
  else
    view = (
      <Browse
        key={slug}
        locationKey={key}
        collection={collection}
        number={params.get("volume")}
        start={Number(params.get("at") || 1)}
      />
    );
  return <div className="safw-hadith">{view}</div>;
}
