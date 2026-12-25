import axios from "axios";
import { quran } from "./api";

const quranApi = axios.create({ timeout: 22000, baseURL: "https://api.quran.com/api/v4" });

// Merge by authoritative edition IDs and verse keys, never array order.
export async function supplement(rows,requested,chapter,page,ayah,signal) {
  const ids=requested.map(Number);
  const missing=ids.filter(id=>rows.some(v=>!v.translations?.some(t=>t.resource_id===id)));
  if(!missing.length) return rows;
  const extra=new Map();
  for(let i=0;i<missing.length;i+=10) {
    if(signal?.aborted) return rows;
    const batch=missing.slice(i,i+10);
    const data=await quran.readerTranslations(chapter,batch,page,ayah,signal).catch(()=>null);
    if(data?.source!=="quran-foundation") continue;
    for(const v of rows) {
      const entries=extra.get(v.verse_key) || new Map((v.translations || []).map(t=>[t.resource_id,t]));
      for(const t of data.verses[v.verse_key] || []) {
        if(batch.includes(t.resource_id) && !entries.has(t.resource_id)) entries.set(t.resource_id,t);
      }
      extra.set(v.verse_key,entries);
    }
  }
  return rows.map(v=>extra.has(v.verse_key)?{...v,translations:ids.map(id=>extra.get(v.verse_key).get(id)).filter(Boolean)}:v);
}

export const qurancom = {
  // Get list of all chapters (Surahs)
  chapters: () => quranApi.get("/chapters?language=en").then((r) => r.data.chapters.map(c => ({
    number: c.id,
    name: c.name_arabic,
    englishName: c.name_simple,
    englishNameTranslation: c.translated_name.name,
    revelationType: c.revelation_place === "makkah" ? "Meccan" : "Medinan",
    numberOfAyahs: c.verses_count,
  }))),

  // Get chapter info
  chapter: (id) => quranApi.get(`/chapters/${id}?language=en`).then((r) => {
    const c = r.data.chapter;
    return {
      number: c.id,
      name: c.name_arabic,
      englishName: c.name_simple,
      englishNameTranslation: c.translated_name.name,
      revelationType: c.revelation_place === "makkah" ? "Meccan" : "Medinan",
      revelationOrder: c.revelation_order,
      versesCount: c.verses_count,
      bismillah_pre: c.bismillah_pre
    };
  }),

  // Get chapter info (Themes and Purpose / Tafsir Summary)
  chapterInfo: (id) => quranApi.get(`/chapters/${id}/info?language=en`).then((r) => r.data.chapter_info),

  // Get translations
  translations: async () => {
    const results=await Promise.allSettled([
      quranApi.get("/resources/translations?language=en").then(r=>r.data.translations),
      quran.readerEditions(),
    ]);
    return [...new Map(results.flatMap(r=>r.value || []).map(t=>[t.id,t])).values()];
  },

  // Get reciters
  reciters: () => quranApi.get("/resources/recitations?language=en").then((r) => r.data.recitations),

  tafsirs: () => quranApi.get("/resources/tafsirs?language=en").then(r => r.data.tafsirs),
  tafsir: (edition, key) => quranApi.get("/tafsirs/" + edition + "/by_ayah/" + key).then(r => r.data.tafsir),
  footnote: id => quranApi.get("/foot_notes/" + id).then(r => r.data.foot_note.text).catch(()=>quran.readerFootnote(id)),
  pageStart: page => quranApi.get("/verses/by_page/" + page, { params: { per_page: 1 } }).then(r => r.data.verses[0]),
  verse: (key, translations, signal) => quranApi.get("/verses/by_key/"+key,{
    signal, params:{fields:"text_uthmani,text_indopak",translations:translations.join(",")}
  }).then(async r=>{
    const [s,n]=key.split(":");
    return (await supplement([r.data.verse],translations,s,1,n,signal))[0];
  }),
  search: (query,page,signal) => quranApi.get("/search",{
    signal, params:{q:query,page,size:12,language:"en"}
  }).then(r=>r.data.search),
  chapterAudio: (chapter, reciter, signal) => quranApi.get(
    "/chapter_recitations/" + reciter + "/" + chapter, { params: { segments: true }, signal }
  ).then(r => r.data.audio_file),

  // Verse reciter IDs and chapter reciter IDs are separate Quran Foundation catalogs.
  verseAudio: (key, reciter, signal) => quranApi.get("/verses/by_key/" + key, {
    params: { audio: reciter }, signal
  }).then(r => r.data.verse.audio),

  verses: async (chapter, translations, language, signal) => {
    const fetchPage = page => quranApi.get("/verses/by_chapter/" + chapter, {
      signal,
      params: {
        language, words: true, translations,
        fields: "text_uthmani,text_indopak",
        word_fields: "text_uthmani,text_uthmani_tajweed,text_indopak,code_v1,code_v2,v1_page,v2_page",
        page, per_page: 50
      }
    }).then(async r => ({...r.data,verses:await supplement(r.data.verses, translations.split(",").map(Number),chapter,page,undefined,signal)}));
    const first = await fetchPage(1);
    const rest = await Promise.all(Array.from({ length: first.pagination.total_pages - 1 }, (_, i) => fetchPage(i + 2)));
    return [first, ...rest].flatMap(page => page.verses);
  },
};
