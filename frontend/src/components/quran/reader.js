import { pageWords } from "./pageMap";

export const extendedLanguages = { sd:"سنڌي", zh:"简体中文", fr:"Français", sq:"Shqip", dv:"ދިވެހި", inh:"ʁəlʁɑj mot", ml:"മലയാളം" };
export const languages = { en: "English", ur: "اردو", bn: "বাংলা", id: "Indonesia", hi: "हिन्दी", fa: "فارسی", tr: "Türkçe", ta: "தமிழ்", ...extendedLanguages };
export const defaults = {
  script: "uthmani", font: "v2", size: 32, translationSize: 18, wordSize: 14,
  translations: [20], layout: "lines", language: "en", mode: "verse",
  hoverMeaning: true, hoverLatin: false, meaning: false, latin: false,
  showRules:true, pronounce: true, mushafLines: true, glyphCopy: false, reciter: 7, follow: true, playTip: false, autoNext: false,
  volume: 1, speed: 1, tafsir: 169, speakTranslation: false, speakTafsir: false,
};
export const prefKey = "safw:reader:1";

function sizes(prefs) {
  const clamp = (value,min,max,base) => Number.isFinite(Number(value)) ?
    Math.min(max,Math.max(min,Math.round(Number(value)))) : base;
  return {...prefs,size:clamp(prefs.size,20,60,defaults.size),
    wordSize:clamp(prefs.wordSize,10,26,defaults.wordSize),
    translationSize:clamp(prefs.translationSize,13,32,defaults.translationSize)};
}

export function preferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(prefKey));
    if (saved) {
      delete saved.theme;
      return sizes({ ...defaults, ...saved });
    }
    const old = key => localStorage.getItem("deenguide:" + key);
    const words = JSON.parse(old("wbw") || "{}");
    const translations = [].concat(JSON.parse(old("v4-translation") || "20")).map(Number).filter(id => id > 0);
    return sizes({
      ...defaults, translations: translations.length ? [...new Set(translations)] : [20],
      script: old("script") || defaults.script,
      size: old("font-size") ? 18 + 6 * Number(old("font-size")) : 32,
      translationSize: old("translation-font-size") ? 13 + 2 * Number(old("translation-font-size")) : 18,
      reciter: Number(old("v4-reciter")) || 7, speed: Number(old("speed")) || 1,
      volume: Number(old("volume") ?? 1), follow: old("auto-scroll") !== "false",
      playTip: old("tooltip-on-play") === "true", meaning: !!words.translation,
      latin: !!words.transliteration, hoverLatin: !!words.hoverTransliteration,
      language: languages[words.language] ? words.language : "en",
      pronounce: words.onClick !== "none",
    });
  } catch { return defaults; }
}

export function plain(html = "") {
  return (html || "").replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<\/(?:p|h\d|li|div)>|<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|lt|gt|nbsp|quot|#39);/g, s => ({
      "&amp;":"&", "&lt;":"<", "&gt;":">", "&nbsp;":" ", "&quot;":'"', "&#39;":"'"
    })[s]).trim();
}

export function attachMeanings(rows, pages, language) {
  const glosses = new Map();
  for (const data of pages) {
    if (data.source !== "quran-foundation" || data.language !== language) throw Error("Wrong word resource");
    Object.entries(data.verses).forEach(([k,v])=>glosses.set(k,v));
  }
  return rows.map(v=>{
    const words=glosses.get(v.verse_key);
    if (!words) throw Error("Missing word resource");
    return {...v, words:v.words.map(w=>({...w, translation:{
      text:words[w.position] || "", language_name:extendedLanguages[language]
    }}))};
  });
}

export function formatVerses(chapter, verses, ids) {
  if (verses.length !== chapter.versesCount) throw Error("Incomplete chapter");
  return verses.map((v, i) => {
    if (v.verse_key !== chapter.number + ":" + (i+1) || !v.text_uthmani || !v.words?.length) throw Error("Incomplete verse");
    return { ...v, words:pageWords(v), translations: ids.map(id => v.translations?.find(t => t.resource_id === id)).filter(Boolean) };
  });
}

export function credit(list, id) {
  const item = list.find(t => t.id === id);
  return item?.name || item?.author_name || (id === 20 ? "Saheeh International" : "Quran.com edition " + id);
}

export function reciterName(list, id) {
  const r = list.find(x => x.id === id);
  return r ? [r.reciter_name, r.style].filter(Boolean).join(" · ") : id === 7 ? "Mishari Rashid al-\u0060Afasy" : "Reciter " + id;
}

export function audioUrl(url, word = false) {
  if (!url) return "";
  const src = new URL(url, word ? "https://audio.qurancdn.com/" : "https://verses.quran.com/");
  if (!/^(https?:)$/.test(src.protocol)) return "";
  src.protocol = "https:";
  return src.href;
}

// Quran Foundation chapter segments are [position, from, to]. Verse recordings
// use [zero-based index, position, from, to]. Keep repeated words in time order.
function timedWords(segments) {
  // Some recordings contain bare [position] records between valid cues.
  // A binary search needs complete, ordered intervals, including repetitions.
  if (!Array.isArray(segments)) return [];
  return segments.filter(s=>Array.isArray(s) && (s.length===3 || s.length===4))
    .map(s=>s.slice(-3))
    .filter(([position,from,to])=>Number.isInteger(position) && position>0 &&
      Number.isFinite(from) && from>=0 && Number.isFinite(to) && from<to)
    .sort((a,b)=>a[1]-b[1]);
}

export function timeline(file, verses) {
  const times = [...(file?.timestamps || [])].sort((a,b) => a.timestamp_from - b.timestamp_from);
  if (!file?.audio_url || !times.length || times.length !== verses.length) return null;
  if (times.some((t,i) => t.verse_key !== verses[i].verse_key || !Number.isFinite(t.timestamp_from)
    || (i && t.timestamp_from <= times[i-1].timestamp_from))) return null;
  return times.map((t,i) => ({
    n: i+1, start: t.timestamp_from, segments: timedWords(t.segments)
  }));
}

export function verseTiming(audio, n) {
  return [{ n, start: 0, segments: timedWords(audio.segments) }];
}

function latest(list, ms, start) {
  let lo = 0, hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (start(list[mid]) <= ms) lo = mid + 1;
    else hi = mid;
  }
  return list[lo-1];
}

export function positionAt(times, ms) {
  const verse = latest(times, ms, t => t.start) || times[0];
  const segment = latest(verse.segments, ms, s => s[1]);
  return { verse: verse.n, word: segment && ms<segment[2] ? segment[0] : null };
}

export function afterVerse(plan, current) {
  if (plan.pass < plan.each) return { ...plan, pass: plan.pass+1, next: current };
  if (current < plan.to) return { ...plan, pass: 1, next: current+1 };
  if (!plan.times || plan.round < plan.times) return { ...plan, pass: 1, round: plan.round+1, next: plan.from };
  return null;
}

export function follow(el, block = "center") {
  el?.scrollIntoView({ block, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

export function clock(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const hrs = Math.floor(seconds/3600);
  const mins = Math.floor(seconds/60)%60;
  const pad = n => String(n).padStart(2,"0");
  return (hrs ? hrs+":"+pad(mins) : mins) + ":" + pad(Math.floor(seconds%60));
}
