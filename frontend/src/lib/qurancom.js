import { muyassarRange } from "../components/quran/translationGroups";
import axios from "axios";
import { quran } from "./api";

const quranApi = axios.create({ timeout: 22000, baseURL: "https://api.quran.com/api/v4" });

// Public v4 can omit an entire ayah when the only requested edition
// has no record. Include the complete edition 20 for the verse list only.
// currentEditions filters each response down to the user's selection.
function publicEditions(ids) {
  return [...new Set([...ids.map(Number),20])].join(",");
}

// Keep a translation and its footnotes on the same provider revision.
// Some public edition IDs are absent from the newer catalog and vice versa.
export async function currentEditions(rows, requested, chapter, page, ayah, signal) {
  const ids = requested.map(Number);
  const updates = new Map();
  let wordRows;
  for (let start=0; start<ids.length; start+=10) {
    if (signal?.aborted) throw signal.reason || new DOMException("Aborted","AbortError");
    const batch=ids.slice(start,start+10);
    const complete = rows.every(v=>batch.every(id=>v.translations?.some(t=>t.resource_id===id)));
    const data = await quran.readerTranslations(chapter,batch,page,ayah,signal,complete?6000:20000).catch(()=>null);
    if (signal?.aborted) throw signal.reason || new DOMException("Aborted","AbortError");
    if (data?.source !== "quran-foundation") continue;
    wordRows ??= data.words;
    for (const row of rows) {
      const byId = updates.get(row.verse_key) || new Map();
      for (const item of data.verses?.[row.verse_key] || []) {
        if (batch.includes(item.resource_id) && item.text?.trim()) {
          byId.set(item.resource_id,{...item,source:data.source});
        }
      }
      updates.set(row.verse_key,byId);
    }
  }
  return rows.map(row=>{
    const records=wordRows?.[row.verse_key];
    let words=row.words;
    // The chapter and word IDs must agree before adopting a newer edition.
    // Never replace the selected non-English word language with English.
    if (Array.isArray(records) && words?.length===records.length &&
        words.every((w,i)=>w.position===i+1 && w.id===records[i]?.[0] &&
          typeof records[i][1]==="string" && records[i][1].trim())) {
      words=words.map((w,i)=>{
        const [,arabic,meaning]=records[i];
        const translation=w.translation?.language_name==="english" && typeof meaning==="string" && meaning.trim()
          ? {...w.translation,text:meaning} : w.translation;
        return {...w,text_uthmani:arabic,translation};
      });
    }
    return {...row,words,translations:ids.map(id=>updates.get(row.verse_key)?.get(id)
      || row.translations?.find(t=>t.resource_id===id && t.text?.trim())).filter(Boolean)};
  });
}

export const qurancom = {
  // Get list of all chapters (Surahs)
  chapters: () => quranApi.get("/chapters?language=en").then((r) => r.data.chapters.map(c => ({
    number: c.id,
    revelationOrder: c.revelation_order,
    name: c.name_arabic,
    englishName: c.name_simple,
    englishNameTranslation: c.translated_name.name,
    revelationType: c.revelation_place === "makkah" ? "Meccan" : "Medinan",
    numberOfAyahs: c.verses_count,
  }))),

  // Get chapter info
  chapter: (id) => quranApi.get(`/chapters/${id}?language=en`).then((r) => {
    const c = r.data.chapter;
    if (c?.id!==Number(id)) throw Error("Incorrect surah");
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
  chapterInfo: (id) => quranApi.get(`/chapters/${id}/info?language=en`).then(({data}) => {
    if (data.chapter_info?.chapter_id !== Number(id)) throw Error("Chapter information unavailable");
    return data.chapter_info;
  }),

  chapterSummary: async (id,language) => {
    const row = await quran.readerInfo(id,language);
    if (row?.provider !== "quran-foundation" || row.chapter_id !== id ||
        row.language !== language || !row.text || !row.source) throw Error("Chapter information unavailable");
    return row;
  },

  // Get translations
  translations: async () => {
    const results=await Promise.allSettled([
      quranApi.get("/resources/translations?language=en").then(r=>r.data.translations),
      quran.readerEditions(),
    ]);
    const entries=new Map(results.flatMap(r=>r.value || []).map(t=>[t.id,t]));
    // The catalogs both group the Latin-script edition under Urdu.
    // Preserve the original metadata and give it its own searchable script label.
    if(entries.has(831))entries.set(831,{...entries.get(831),name:"Abul Ala Maududi (Roman Urdu)",language_name:"Roman Urdu"});
    return [...entries.values()];
  },

  // Get reciters
  reciters: () => quranApi.get("/resources/recitations?language=en").then((r) => r.data.recitations),

  tafsirs: () => quran.readerTafsirs().catch(()=>quranApi.get("/resources/tafsirs?language=en").then(r => r.data.tafsirs)),
  tafsir: (edition, key) => quran.readerTafsir(edition,key).then(result => {
    if (result?.source !== "quran-foundation" || result.resource_id !== Number(edition) ||
        !Array.isArray(result.verses) || !result.verses.includes(key) || typeof result.text!=="string" || !result.text.trim()) throw Error("Tafsir unavailable for this verse");
    return result;
  }),
  footnote: (id,source) => source==="quran-foundation" ? quran.readerFootnote(id)
    : quranApi.get("/foot_notes/" + id).then(r => r.data.foot_note.text),
  teacherVerse: async (key,signal)=>{
    const {data}=await quranApi.get("/verses/by_key/"+key,{signal,params:{
      words:true,word_fields:"text_uthmani,text_uthmani_tajweed"
    }});
    if(data.verse?.verse_key!==key)throw Error("Verse mismatch");
    return data.verse.words;
  },
  recitationPage: async (page,signal)=>{
    const {data}=await quranApi.get("/verses/by_page/"+page,{signal,params:{
      words:true,per_page:50,word_fields:"text_uthmani,text_indopak,text_indopak_nastaleeq,text_imlaei,code_v2,v2_page"
    }});
    if(data.pagination?.next_page)throw Error("Unexpected page length");
    return data.verses;
  },
  pageKeys: async (page,signal) => {
    const keys=[];
    for(let index=1;index<=6;index++){
      const {data}=await quranApi.get("/verses/by_page/"+page,{signal,params:{per_page:50,page:index}});
      if(!data.verses?.length || data.verses.some(v=>v.page_number!==page)) break;
      keys.push(...data.verses.map(v=>v.verse_key));
      if(!data.pagination?.next_page) return keys;
      if(data.pagination.next_page!==index+1) break;
    }
    throw Error("Incomplete Mushaf page");
  },
  pageStart: page => quranApi.get("/verses/by_page/" + page, { params: { per_page: 1 } }).then(r => r.data.verses[0]),
  verse: (key, translations, signal) => quranApi.get("/verses/by_key/"+key,{
    signal, params:{fields:"text_uthmani,text_indopak",translations:publicEditions(translations)}
  }).then(async r=>{
    if (r.data.verse?.verse_key!==key) throw Error("Incorrect verse");
    const [s,n]=key.split(":");
    const [row]=await currentEditions([r.data.verse],translations,s,1,n,signal);
    const group=translations.includes(1014) && muyassarRange(key);
    if (group) {
      const direct=row.translations.find(t=>t.resource_id===1014);
      if (direct && group.first===Number(n)) row.muyassar={...group,item:direct};
      if (!direct && group.first!==Number(n)) {
        const anchor=await qurancom.verse(s+":"+group.first,[1014],signal).catch(()=>null);
        const item=anchor?.translations.find(t=>t.resource_id===1014);
        if(item) row.muyassar={...group,item};
      }
    }
    return row;
  }),
  search: (query,page,signal) => quranApi.get("/search",{
    signal, params:{q:query,page,size:12,language:"en"}
  }).then(r=>r.data.search),
  chapterAudio: (chapter, reciter, signal) => quranApi.get(
    "/chapter_recitations/" + reciter + "/" + chapter, { params: { segments: true }, signal }
  ).then(r => r.data.audio_file?.chapter_id===Number(chapter) ? r.data.audio_file : null),

  // Verse reciter IDs and chapter reciter IDs are separate Quran Foundation catalogs.
  verseAudio: (key, reciter, signal) => quranApi.get("/verses/by_key/" + key, {
    params: { audio: reciter }, signal
  }).then(r => r.data.verse?.verse_key===key ? r.data.verse.audio : null),

  verses: async (chapter, translations, language, signal) => {
    const fetchPage = page => quranApi.get("/verses/by_chapter/" + chapter, {
      signal,
      params: {
        language, words: true, translations:publicEditions(ids),
        fields: "text_uthmani,text_indopak",
        word_fields: "text_uthmani,text_uthmani_tajweed,text_indopak,code_v1,code_v2,v1_page,v2_page",
        page, per_page: 50
      }
    }).then(r=>r.data);
    const ids = translations.split(",").map(Number);
    const first = await fetchPage(1);
    const pages = await Promise.all(Array.from({length:first.pagination.total_pages},async (_,i)=>{
      const data = i ? await fetchPage(i+1) : first;
      return currentEditions(data.verses,ids,chapter,i+1,undefined,signal);
    }));
    return pages.flat();
  },
};
