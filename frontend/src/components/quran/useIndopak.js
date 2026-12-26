import { useEffect, useMemo, useState } from "react";
import { quran } from "../../lib/api";

// Cache public verse glyphs only. A page of 50 may span several printed pages.
const chunks = new Map();
function chunk(chapter,page) {
  const key = chapter+":"+page;
  if (!chunks.has(key)) {
    if (chunks.size >= 12) chunks.delete(chunks.keys().next().value);
    const request = quran.readerIndopak(chapter,page).then(data => {
      if (data.source !== "quran-foundation" || !data.verses) throw Error("Missing script");
      return data.verses;
    }).catch(error => {
      chunks.delete(key);
      throw error;
    });
    chunks.set(key,request);
  }
  return chunks.get(key);
}

export function applyIndopak(list,records) {
  return list.map(v => {
    const glyphs = records[v.verse_key];
    if (glyphs?.length !== v.words.length || !v.words.every((w,i) =>
      glyphs[i]?.[0] === w.id && typeof glyphs[i][1] === "string" && glyphs[i][1].trim())) return v;
    return {...v, words:v.words.map((w,i)=>({...w,text_indopak_nastaleeq:glyphs[i][1]}))};
  });
}

export default function useIndopak(list,enabled) {
  const [data, set] = useState(null);
  const chapter = list[0].verse_key.split(":")[0];
  const first = Math.ceil(list[0].verse_number / 50);
  const last = Math.ceil(list.at(-1).verse_number / 50);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    Promise.all(Array.from({length:last-first+1},(_,i)=>chunk(chapter,first+i)))
      .then(pages => { if (live) set(Object.assign({},...pages)); })
      .catch(() => { if (live) set(null); }); // Retain the provider's Unicode IndoPak.
    return () => { live = false; };
  },[chapter,first,last,enabled]);
  return useMemo(()=>enabled && data ? applyIndopak(list,data) : list,[enabled,list,data]);
}
