import { hizbRanges } from "../../lib/hizbRanges";

export const limits={surah:114,page:604,juz:30,hizb:60};

export function passageBounds(unit,id,keys) {
  if(!Object.hasOwn(limits,unit) || !Number.isInteger(id) || id<1 || id>limits[unit]) throw Error("Invalid reading range");
  if(unit==="surah") return [id,1,id,Infinity];
  if(unit==="page") {
    if(!keys?.length || !keys.every(k=>/^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(k))) throw Error("Missing page bounds");
    const [s,a,last,b]=[keys[0],keys.at(-1)].flatMap(k=>k.split(":").map(Number));
    if(s>last || last>114 || last-s>=keys.length) throw Error("Invalid page bounds");
    return [s,a,last,b];
  }
  const end=unit==="juz"?2*id:id;
  const [s,a]=hizbRanges[end-(unit==="juz"?2:1)];
  return [s,a,...hizbRanges[end-1][2].split(":").map(Number)];
}

// Keep full chapters for study, copying, recitation and bookmarks. Only the
// displayed slice is bounded. Never renumber an ayah inside a page or juz.
export function sliceChapter(chapter,verses,bounds) {
  const [first,from,last,to]=bounds;
  const start=chapter.number===first?from:1;
  const end=chapter.number===last && Number.isFinite(to)?to:verses.length;
  if(start<1 || end<start || end>verses.length) throw Error("Invalid chapter slice");
  return {chapter,verses,start,end,visible:verses.slice(start-1,end)};
}

export function groupPages(parts,single) {
  const pages=[];
  for(const part of parts) {
    for(const v of single?[part.verses[single-1]]:part.visible) {
      const prev=pages.at(-1);
      if(prev?.part===part && prev.page===v.page_number) prev.list.push(v);
      else pages.push({part,page:v.page_number,list:[v]});
    }
  }
  return pages;
}
