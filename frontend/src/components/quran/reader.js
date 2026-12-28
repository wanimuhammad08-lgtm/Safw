import { attachGroups } from "./translationGroups";
import { pageWords } from "./pageMap";

export const extendedLanguages = { sd:"سنڌي", zh:"简体中文", fr:"Français", sq:"Shqip", dv:"ދިވެހި", inh:"ʁəlʁɑj mot", ml:"മലയാളം" };
export const languages = { en: "English", ur: "اردو", bn: "বাংলা", id: "Indonesia", hi: "हिन्दी", fa: "فارسی", tr: "Türkçe", ta: "தமிழ்", ...extendedLanguages };
export const highlights={gold:"Gold",teal:"Teal",blue:"Blue",plum:"Plum"};
export const defaults = {
  highlight:"gold",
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
  return {...prefs,highlight:Object.hasOwn(highlights,prefs.highlight)?prefs.highlight:defaults.highlight,size:clamp(prefs.size,20,60,defaults.size),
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
  const rows=verses.map((v, i) => {
    const words=v.words;
    const marker=String(i+1).replace(/\d/g,digit=>"٠١٢٣٤٥٦٧٨٩"[digit]);
    if (v.verse_number!==i+1 || v.verse_key!==chapter.number+":"+(i+1) || !v.text_uthmani?.trim() ||
        !Array.isArray(words) || words.length<2 || words.some((word,index)=>
          word?.position!==index+1 || (index===words.length-1
            ? word.char_type_name!=="end" || word.text_uthmani!==marker
            : word.char_type_name!=="word" || !word.text_uthmani?.trim()))) throw Error("Incomplete verse");
    return { ...v, words:pageWords(v), translations: ids.map(id => v.translations?.find(t => t.resource_id === id)).filter(Boolean) };
  });
  return ids.includes(1014) ? attachGroups(chapter.number,rows) : rows;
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

// Quran Foundation audio fields: chapter cues are one-based. Verse cues
// use a zero-based [from, to) range, sometimes spanning a whole phrase.
// Normalize to [first position, start ms, end ms, last position] without
// guessing word boundaries inside a phrase or across a silent gap.
function numericCue(x) {
  return typeof x==="string" && /^\d+(?:\.\d+)?$/.test(x) ? Number(x) : x;
}
function timedWords(segments,verse,individual) {
  if (!Array.isArray(segments)) return [];
  const count=verse?.words?.filter(w=>w.char_type_name!=="end").length;
  const result=[];
  for (const raw of segments) {
    if (!Array.isArray(raw) || raw.length!==(individual?4:3)) continue;
    const values=raw.map(numericCue);
    const [last,from,to]=values.slice(-3);
    const first=individual ? (Number.isInteger(values[0]) ? values[0]+1 : 0) : last;
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) ||
        first<1 || last<first || (count && last>count) ||
        !Number.isFinite(from) || !Number.isFinite(to) || from<0 || from>=to) continue;
    result.push([first,from,to,last]);
  }
  return result.sort((a,b)=>a[1]-b[1]);
}

// A gap is not a license to renumber the remaining words. Preserve the
// provider's explicit positions, including repetitions. Prefer a complete
// paired file when available, but never extrapolate into an untimed gap.
function verifiedCues(cues,verse) {
  const count=verse?.words?.filter(w=>w.char_type_name!=="end").length;
  const covered=new Set();
  const segments=[];
  let ordered=true;
  for (let i=0;i<cues.length;i++) {
    const [first,start,end,last]=cues[i];
    // No tie-breaker exists for two labels starting at the same instant.
    if(cues[i-1]?.[1]===start || cues[i+1]?.[1]===start) continue;
    if(first>covered.size+1) ordered=false;
    if(count) for(let pos=first;pos<=last;pos++) covered.add(pos);
    segments.push([first,start,Math.min(end,cues[i+1]?.[1] ?? end),last]);
  }
  // An isolated label in a multi-word verse can be for the wrong
  // word (e.g. AbdulBaset Mujawwad 1:4). A complete phrase is valid.
  if(count>1 && covered.size===1) return {segments:[],partial:true};
  return {segments,partial:!segments.length || (!!count && (!ordered || covered.size!==count))};
}

// Duration comes from the actual media element, never the API file size.
// Allow short encoder padding and leading/trailing silence. Large discrepancies
// mean the advertised clock is unsafe even when every verse key matches.
export function recordingFits(times, duration, chapter) {
  if (!Number.isFinite(duration) || duration<=0) return true;
  const last=times.at(-1);
  const end=last.segments.at(-1)?.[2] || 0;
  const ms=duration*1000;
  if(!chapter) return end<=ms+250;
  if(last.start>=ms || end>ms+2500) return false;
  return !Number.isFinite(last.stop) || Math.abs(ms-last.stop)<=2500;
}

export function timeline(file, verses) {
  if (!Array.isArray(file?.timestamps) || file.timestamps.some(t=>!t)) return null;
  const times = [...file.timestamps].sort((a,b) => a.timestamp_from - b.timestamp_from);
  if (!file?.audio_url || !times.length || times.length !== verses.length) return null;
  if (times.some((t,i) => t.verse_key !== verses[i].verse_key || !Number.isFinite(t.timestamp_from)
    || (i && t.timestamp_from <= times[i-1].timestamp_from))) return null;
  // A chapter may contain overlapping ayahs (e.g. AbdulBaset Murattal
  // 2:25 and 2:26). Use paired verse files if the chapter is inconsistent.
  // Allow up to one second of boundary jitter, never a cue from another ayah.
  const track=[];
  for (const [i,t] of times.entries()) {
    const start=t.timestamp_from;
    const stop=times[i+1]?.timestamp_from ?? Infinity;
    const cues=timedWords(t.segments,verses[i],false);
    if (start<0 || t.timestamp_to>stop+1000 || cues.some(s=>s[2]>stop+1000)) return null;
    const segments=[];
    for (const [first,from,to,last] of cues) {
      if(from<start-1000 || from>=stop || to<=start) continue;
      segments.push([first,Math.max(from,start),Math.min(to,stop),last]);
    }
    track.push({n:i+1,start,stop:t.timestamp_to,...verifiedCues(segments,verses[i])});
  }
  return track;
}

export function verseTiming(audio, n, verse) {
  return [{n,start:0,...verifiedCues(timedWords(audio.segments,verse,true),verse)}];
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
  if (!segment || ms>=segment[2]) return {verse:verse.n,word:null};
  return {verse:verse.n,word:segment[0],...(segment[3]>segment[0]?{through:segment[3]}:{})};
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
