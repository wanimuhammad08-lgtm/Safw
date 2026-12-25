export const PAGE_SIZE = 25;
export const SETTINGS = "safw:hadith:reader:v1";
export const PROGRESS = "safw:hadith:position:v1";

export function stored(key, fallback = null) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function remember(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Private browsing can disable storage. */
  }
}

export function preferences() {
  const value = stored(SETTINGS, {});
  const size = (n, min, max, fallback) => (Number.isInteger(n) ? Math.max(min, Math.min(max, n)) : fallback);
  return {
    mode: ["Both", "English", "Arabic"].includes(value.mode) ? value.mode : "Both",
    en: size(value.en, 15, 28, 17),
    ar: size(value.ar, 18, 38, 23),
  };
}

export function href(collection, volume, position) {
  const params = new URLSearchParams({ collection });
  if (volume) params.set("volume", volume);
  if (position > 1) params.set("at", position);
  return "/hadith?" + params;
}

export function linkTo(item) {
  if (item.position && item.book_number) return href(item.collection, item.book_number, item.position);
  return "/hadith?" + new URLSearchParams({ book: item.collection, number: item.number });
}

export const bookLabel = (n) => (n === "introduction" ? "Introduction" : "Book " + n);
export const countLabel = (n) => (n === 1 ? "1 book" : n + " books");
export const range = (b) =>
  b.first && b.last
    ? "Hadith " + b.first + (b.last !== b.first ? "–" + b.last : "")
    : b.count + (b.count === 1 ? " entry" : " entries");
export const reference = (a) =>
  a.collection_name +
  (a.standard_number ? " " + a.standard_number : " · " + bookLabel(a.book_number) + " · Entry " + a.position);
export const inBook = (a) => bookLabel(a.book_number) + ", Hadith " + a.position;
export const chapterKey = (a) =>
  JSON.stringify([a.chapter_id, a.chapter_number, a.chapter_title, a.chapter_title_ar]);
export const normalized = (s) =>
  String(s ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/ى/g, "ي")
    .replace(/[٠-٩۰-۹]/g, (d) => d.charCodeAt(0) % 16)
    .trim();

export function filterBooks(books, query) {
  const q = normalized(query);
  return books.filter(
    (b) =>
      !q ||
      normalized([b.number, b.title, b.title_ar].join(" ")).includes(q) ||
      (+q >= b.first && +q <= b.last),
  );
}

export function sourceGrades(item) {
  // Sunnah.com omits the collection-wide Sahih label on the two Sahih collections.
  const sahihCollection = item.collection === "bukhari" || item.collection === "muslim";
  return (item.grades || []).filter((g) => {
    if (!g?.grade?.trim()) return false;
    return !sahihCollection || !!g.graded_by?.trim() || !["sahih", "صحيح"].includes(normalized(g.grade));
  });
}

export function gradeLabel(item) {
  const all = sourceGrades(item);
  const english = all.filter((g) => g.lang === "en");
  return (english.length ? english : all)
    .map((g) =>
      g.graded_by && !g.grade.includes(g.graded_by) ? g.grade + " (" + g.graded_by + ")" : g.grade,
    )
    .join(" · ")
    .replace(/[\r\n]+/g, "\n");
}

export function searchParams(query, catalog) {
  const match = /^(.+?)[ :]+(\d+[a-z]?)$/.exec(normalized(query));
  const c =
    match && catalog.find((c) => [c.slug, c.name, c.name_ar].some((name) => normalized(name) === match[1]));
  return c ? { book: c.slug, q: match[2] } : { q: query };
}

// Capture offsets only. Never normalize or retype any of the displayed source text.
export function chainParts(text) {
  const stop = text.search(
    /(?:عَنِ النَّبِيِّ|قَالَ رَسُولُ اللَّهِ|قَالَ النَّبِيُّ|عَنِ النَّبِيِّ|قَالَ رَسُولُ اللَّهِ|قَالَ النَّبِيُّ)/u,
  );
  if (stop <= 0) return [text];
  const parts = [];
  let cursor = 0;
  for (const m of text
    .slice(0, stop)
    .matchAll(/(?:حَدَّثَنَا |حَدَّثَنَا |عَنْ |أَخْبَرَنَا )([^،]{1,75})(?=،)/gu)) {
    const end = m.index + m[0].length;
    parts.push(text.slice(cursor, end - m[1].length), m[1]);
    cursor = end;
  }
  return [...parts, text.slice(cursor)];
}
