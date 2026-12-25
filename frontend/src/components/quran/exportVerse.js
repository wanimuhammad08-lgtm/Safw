import { credit, plain } from "./reader";

export function formatVerse(v, options, chapter, editions, url, footnotes={}) {
  const {script,glyph,ids,reference,link}=options;
  const arabic=script==="indopak" ? v.text_indopak : v.text_uthmani;
  if(script && !arabic) throw Error("Script unavailable");
  let text=arabic;
  if(glyph && script==="uthmani"){
    if(!v.words.every(w=>w["code_"+glyph])) throw Error("Page glyphs unavailable");
    text=v.words.map(w=>w["code_"+glyph]).join(" ");
  }
  const translations=ids.map(id=>{
    const t=v.translations.find(row=>row.resource_id===id);
    if(!t) throw Error("Selected translation unavailable");
    const notes=[];
    const body=t.text.replace(/<sup\b[^>]*foot_note=["']?(\d+)[^>]*>.*?<\/sup>/gi,(_,key)=>{
      if(!options.footnotes) return "";
      if(!footnotes[key]) throw Error("Footnote unavailable");
      notes.push("["+ (notes.length+1) +"] "+footnotes[key]);
      return "["+notes.length+"]";
    });
    return [plain(body),"— "+credit(editions,id),...notes].join("\n");
  });
  return [script && text,...translations,reference && chapter.englishName+" · Quran "+v.verse_key,link && url].filter(Boolean).join("\n\n");
}

export async function loadFootnotes(rows, ids, get, signal) {
  const unique=new Set();
  for(const v of rows) for(const t of v.translations) if(ids.includes(t.resource_id)){
    for(const m of t.text.matchAll(/<sup\b[^>]*foot_note=["']?(\d+)/gi)) unique.add(m[1]);
  }
  const keys=[...unique], notes={};
  while(keys.length && !signal.aborted) {
    await Promise.all(keys.splice(0,4).map(async key=>{ notes[key]=plain(await get(key)); }));
  }
  return notes;
}
