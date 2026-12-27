import axios from "axios";

// The phone preview proxies /api to the laptop's loopback-only API.
const { hostname, port, protocol } = window.location;
export const phonePreview = process.env.NODE_ENV === "development" && (
  (port === "3000" && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname)) ||
  (protocol === "https:" && hostname.endsWith(".trycloudflare.com"))
);
const BACKEND_URL = phonePreview ? "" : process.env.REACT_APP_BACKEND_URL?.replace(/\/+$/, "") ||
  (["localhost", "127.0.0.1"].includes(window.location.hostname) ? "http://127.0.0.1:8001" : "");
export const API = `${BACKEND_URL}/api`;

const http = axios.create({ baseURL: API, timeout: 60000 });

export const ai = {
  ask: (payload, headers) => http.post("/ai/ask", payload, { headers, timeout: 120000 }).then((r) => r.data),
  history: (headers, before) => http.get("/ai/history", {
    headers, params: { before }, timeout: 12000,
  }).then((r) => r.data),
  clear: (headers) => http.delete("/ai/history", { headers, timeout: 12000 }),
};

export const quran = {
  surahs: () => http.get("/quran/surahs").then((r) => r.data),
  surah: (n, edition = "en.sahih", reciter = "ar.alafasy") =>
    http.get(`/quran/surah/${n}`, { params: { edition, reciter } }).then((r) => r.data),
  search: (q) => http.get("/quran/search", { params: { q } }).then((r) => r.data),
  reciters: () => http.get("/quran/reciters").then((r) => r.data),
  editions: () => http.get("/quran/editions").then((r) => r.data),
  tafsirs: () => http.get("/quran/tafsirs").then((r) => r.data),
  tafsir: (surah, ayah, edition = "en-tafisr-ibn-kathir") =>
    http.get(`/quran/tafsir/${surah}/${ayah}`, { params: { edition } }).then((r) => r.data),
  study: (surah, ayah, kind, page, signal) =>
    http.get("/quran/study/" + surah + "/" + ayah + "/" + kind, {
      signal, params: {page}, timeout: 40000,
    }).then(r => r.data),
  readerEditions: () => http.get("/quran/reader-editions",{timeout:14000}).then(r=>r.data),
  readerTranslations: (s,ids,page,ayah,signal,timeout=20000) => http.get("/quran/reader-editions/"+s,{
    params:{ids:ids.join(","),page,ayah},signal,timeout
  }).then(r=>r.data),
  readerFootnote: id => http.get("/quran/reader-footnote/"+id,{timeout:14000}).then(r=>r.data.text),
  readerInfo: (id,language) => http.get("/quran/reader-info/"+id,{params:{language}}).then(r=>r.data),
  readerTafsirs: () => http.get("/quran/reader-tafsirs").then(r=>r.data),
  readerTafsir: (id,key) => http.get("/quran/reader-tafsir/"+id+"/"+key.replace(":","/")).then(r=>r.data),
  readerIndopak: (chapter,page) => http.get("/quran/reader-indopak/"+chapter,{params:{page}}).then(r=>r.data),
  wordMeanings: (s, lang, page, signal) => http.get("/quran/word-meanings/"+s+"/"+lang, {
    params:{page}, signal, timeout:30000,
  }).then(r=>r.data),
  places: headers => http.get("/quran/reading-places", {headers,timeout:12000}).then(r=>r.data.places),
  place: (slot, value, headers) => http.put("/quran/reading-places/"+slot, value, {headers,timeout:12000}).then(r=>r.data.key),
  notes: headers => http.get("/quran/notes", { headers, timeout: 12000 }).then(r => r.data.items),
  saveNote: (key, text, revision, headers) => http.put("/quran/notes/" + key.replace(":", "/"),
    {text, revision}, {headers, timeout: 12000}).then(r=>r.data),
  removeNote: (key, revision, headers) => http.delete("/quran/notes/" + key.replace(":", "/"),
    {data:{revision}, headers, timeout: 12000}),
  setReadingBookmark: (surah, ayah) =>
    http.post(`/quran/reading-bookmark`, null, { params: { surah, ayah } }).then((r) => r.data).catch(() => null),
  getReadingBookmark: () =>
    http.get("/quran/reading-bookmark").then((r) => r.data).catch(() => null),
};

export const hadith = {
  collections: () => http.get("/hadith/collections").then((r) => r.data),
  search: (params) => http.get("/hadith/search", { params }).then((r) => r.data),
  books: () => http.get("/hadith/v2/books").then((r) => r.data),
  searchV2: (params) => http.get("/hadith/v2/search", { params }).then((r) => r.data),
  detail: (book, number) => http.get(`/hadith/v2/${encodeURIComponent(book)}/${encodeURIComponent(number)}`).then((r) => r.data),
  chapters: (book) => http.get(`/hadith/v2/${book}/chapters`).then((r) => r.data),
  chapter: (book, n, params) =>
    http.get(`/hadith/v2/${book}/chapter/${n}`, { params }).then((r) => r.data),
};

export const duas = {
  categories: () => http.get("/duas/categories").then((r) => r.data),
  category: (id) => http.get(`/duas/category/${id}`).then((r) => r.data),
  topic: (id) => http.get(`/duas/topic/${id}`).then((r) => r.data),
  search: (q) => http.get("/duas/search", { params: { q } }).then((r) => r.data),
  detail: (id) => http.get(`/duas/${id}`).then((r) => r.data),
  bookmarks: () => http.get("/duas/bookmarks").then((r) => r.data),
};
