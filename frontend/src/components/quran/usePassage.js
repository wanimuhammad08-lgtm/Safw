import { useEffect, useState } from "react";
import { toast } from "sonner";
import { quran } from "../../lib/api";
import { qurancom } from "../../lib/qurancom";
import { attachMeanings, extendedLanguages, formatVerses } from "./reader";
import { passageBounds, sliceChapter } from "./passage";

async function loadPart(number,bounds,ids,language,signal) {
  const extended=extendedLanguages[language];
  const [chapter,rows]=await Promise.all([
    qurancom.chapter(number),qurancom.verses(number,ids,extended?"en":language,signal)
  ]);
  const glosses=extended && await Promise.all(Array.from({length:Math.ceil(rows.length/50)},
    (_,i)=>quran.wordMeanings(number,language,i+1,signal)));
  const verses=formatVerses(chapter,extended?attachMeanings(rows,glosses,language):rows,ids.split(",").map(Number));
  return sliceChapter(chapter,verses,bounds);
}

export default function usePassage(unit,id,prefs) {
  const [parts,set]=useState([]);
  const [error,fail]=useState(false);
  const [attempt,retry]=useState(0);
  const [busy,loading]=useState(true);
  const ids=prefs.translations.join(","),lang=prefs.language;
  useEffect(()=>{
    const ac=new AbortController();
    const {signal}=ac;
    async function load() {
      loading(true);
      fail(false);
      const keys=unit==="page"?await qurancom.pageKeys(id,signal):null;
      const bounds=passageBounds(unit,id,keys);
      const result=[];
      let cursor=bounds[0];
      // Limit parallel requests even in the final juz, which spans many surahs.
      async function worker() {
        while(!signal.aborted && cursor<=bounds[2]) {
          const n=cursor++;
          result[n-bounds[0]]=await loadPart(n,bounds,ids,lang,signal);
        }
      }
      await Promise.all(Array.from({length:Math.min(3,bounds[2]-bounds[0]+1)},worker));
      if(signal.aborted) return;
      const rows=result.flatMap(p=>p.visible);
      if(keys && (rows.length!==keys.length || rows.some((v,i)=>v.verse_key!==keys[i] || v.page_number!==id))) {
        throw Error("Mushaf page mismatch");
      }
      set(result);
      if(rows.some(v=>v.translations.length<ids.split(",").length)) toast.info("Some selected translations are unavailable for this passage.");
      loading(false);
    }
    load().catch(()=>{if(!signal.aborted){fail(true);loading(false);ac.abort();}});
    return ()=>ac.abort();
  },[unit,id,ids,lang,attempt]);
  return {parts,busy,error,retry:()=>retry(n=>n+1)};
}
