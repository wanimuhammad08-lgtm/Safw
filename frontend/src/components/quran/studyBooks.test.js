import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {it,expect} from "vitest";
import {topics,wordPage} from "./sourceBook";
import {teacherWords} from "./teacherWords";
import {inspectPhrase} from "./recite";
import {stories,sciences} from "./guideIndex";
import book from "./books/stories.json";
import text from "./books/sciences.json";
it("indexes each printed word exactly once, including both entries on the last page",()=>{
  expect(wordPage(1)).toEqual({page:7,half:null});
  expect(wordPage(24)).toEqual({page:30,half:null});
  expect(wordPage(25)).toEqual({page:31,half:0});
  expect(wordPage(600)).toEqual({page:318,half:1});
  expect(new Set(Array.from({length:600},(_,i)=>JSON.stringify(wordPage(i+1)))).size).toBe(600);
  expect(()=>wordPage(601)).toThrow();
  expect(topics.at(-1)[0]).toBe(126);
});
it("covers the complete 110-page and 59-page supplied books and every chapter boundary",()=>{
  expect(book.length).toBe(110);expect(text.length).toBe(59);
  expect([...book,...text].every(ps=>ps.length && ps.every(p=>!!p.trim()&&!p.includes("\ufffd")))).toBe(true);
  stories.forEach(([title,page],i)=>{
    expect(book[1].join(" ")).toContain((i+1)+". "+title);
    expect(book[page-1].join(" ")).toMatch(/In the Name/i);
  });
  sciences.forEach(([,page],i)=>expect(text[page-1][0]).toContain("CHAPTER "+(i+1)));
});
const dir=process.env.SAFW_AUDIT_DIR;
if(dir)it("checks every word, its rule display and the first error stop across 114 chapters",()=>{
  const path=join(dir,"content");
  const practice=process.env.SAFW_PRACTICE_PAGES;
  const forms=new Map();
  if(practice)for(let i=1;i<=114;i++)for(const verse of JSON.parse(readFileSync(join(practice,i+".json"),"utf8"))){
    forms.set(verse.verse_key,verse.words);
  }
  let count=0;
  const verses=new Set(),noClip=[];
  for(const file of readdirSync(path).filter(s=>/^by-.*\.json$/.test(s))){
    for(const v of JSON.parse(readFileSync(join(path,file),"utf8")).verses){
      verses.add(v.verse_key);
      const words=teacherWords(v.words);

      for(const w of words){
        const rendered=w.parts.map(([str])=>str).join("");
        if(!w.audio_url)noClip.push(v.verse_key+":"+w.position);
        if(rendered!==w.text_uthmani_tajweed.replace(/<[^>]+>/g,"") && rendered!==w.text_uthmani)throw Error(v.verse_key);
        count++;
      }
      if(!practice)continue;
      const source=words.map((w,i)=>{
        const mapped=forms.get(v.verse_key)[i];
        if(mapped.id!==w.id || mapped.position!==w.position)throw Error(v.verse_key);
        return {key:v.verse_key,pos:w.position,form:mapped.text_imlaei,arabic:w.text_uthmani};
      });
      const at=Math.floor(source.length/2);
      const phrase=source.slice(0,at).map(w=>w.form).concat(["خطأ"]).join(" ");
      if(inspectPhrase(source,phrase)?.count!==at)throw Error(v.verse_key);
    }
  }
  expect(verses.size).toBe(6236);expect(count).toBe(77429);
  expect(noClip).toEqual(["36:52:7"]);
},60000);
