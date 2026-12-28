import { limits } from "./passage";

// Search keys only. Never normalize the Arabic returned to the reader.
export function digits(text) {
  return text.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16));
}
export function searchKey(text) {
  return digits(text).normalize("NFD").toLowerCase()
    .replace(/[ٱ]/g,"ا").replace(/ى/g,"ي").replace(/[ـ\p{M}\p{P}\s]/gu,"");
}
export function matchesChapter(chapter,query) {
  const term=digits(query);
  if(!term) return true;
  if(/^\d+$/.test(term)) return String(chapter.number).startsWith(term);
  const key=searchKey(term);
  return !!key && [chapter.name,chapter.englishName,chapter.englishNameTranslation]
    .some(value=>value && searchKey(value).includes(key));
}
export function destination(query,chapters) {
  const text=digits(query);
  const ayah=text.match(/^(\d{1,3})\s*[:：]\s*(\d{1,3})$/);
  if(ayah) {
    const s=Number(ayah[1]), n=Number(ayah[2]);
    const surah=chapters.find(c=>c.number===s);
    if(!Number.isInteger(surah?.numberOfAyahs) || !n || n>surah.numberOfAyahs) return {error:"Check the surah and verse numbers."};
    return {url:"/quran/"+s+"#ayah="+n,label:surah.englishName+" · "+s+":"+n,s,n};
  }
  const unit=text.match(/^(page|juz|hizb)\s*(\d{1,3})$/i);
  if(!unit) return null;
  const type=unit[1].toLowerCase(),number=Number(unit[2]);
  if(!number || number>limits[type]) return {error:"Choose a "+type+" between 1 and "+limits[type]+"."};
  return {url:"/quran/"+type+"/"+number,label:type[0].toUpperCase()+type.slice(1)+" "+number,type,number};
}
