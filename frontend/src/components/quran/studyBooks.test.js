import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {it,expect} from "vitest";
import {inspectPhrase} from "./recite";
import {validKey} from "./studyData";
import {stories} from "./guideIndex";
import book from "./books/stories.json";
import words from "./books/words.json";

it("contains 600 selectable word lessons and all 601 linked examples",()=>{
  expect(words).toHaveLength(600);
  expect(words[0]).toMatchObject({word:"مِنْ",latin:"Min",meaning:"From (Se)",count:3226,coverage:4.35});
  expect(words[599]).toMatchObject({meaning:"Fruits (Phal)",count:16,coverage:81.64});
  expect(words.flatMap(w=>w.examples)).toHaveLength(601);
  expect(words[483].examples.map(x=>x.ref)).toEqual(["52:28","6:63"]);
  for(const [i,row] of words.entries()){
    if(row.n!==i+1 || !row.latin || !row.word || !row.meaning || !row.grammar || !(row.count>0) ||
       !(row.coverage>0 && row.coverage<100) || !row.examples.length)throw Error("Lesson "+(i+1));
    for(const x of row.examples){
      if(!validKey(x.ref) || !x.arabic.length || !x.english.trim() || !x.roman.trim())throw Error("Example "+row.n);
    }
  }
});
it("covers the complete 110-page edition and all 19 stories",()=>{
  expect(book.length).toBe(110);expect(stories.length).toBe(19);
  expect(book.every(ps=>ps.length && ps.every(p=>!!p.trim()&&!/islambasics\.com/i.test(p)&&!p.includes("\ufffd")))).toBe(true);
  stories.forEach(([title,page],i)=>{
    expect(book[1].join(" ")).toContain((i+1)+". "+title);
    expect(book[page-1].join(" ")).toMatch(/In the Name/i);
  });
});
const dir=process.env.SAFW_AUDIT_DIR;
if(dir)it("checks every word, its audio availability and the first error stop across 114 chapters",()=>{
  const path=join(dir,"content");
  const practice=process.env.SAFW_PRACTICE_PAGES;
  const forms=new Map();
  if(practice)for(let i=1;i<=114;i++)for(const verse of JSON.parse(readFileSync(join(practice,i+".json"),"utf8"))){
    forms.set(verse.verse_key,verse.words);
  }
  if(practice)for(const entry of words)for(const {ref,arabic} of entry.examples){
    const verified=forms.get(ref).filter(w=>w.char_type_name==="word").map(w=>w.text_uthmani);
    if(![1,2,107].includes(entry.n))expect(verified).toHaveLength(arabic.length);
    expect(verified.slice(0,arabic.length)).toEqual(arabic);
  }
  let count=0;
  const verses=new Set(),noClip=[];
  for(const file of readdirSync(path).filter(s=>/^by-.*\.json$/.test(s))){
    for(const v of JSON.parse(readFileSync(join(path,file),"utf8")).verses){
      verses.add(v.verse_key);
      const words=v.words.filter(w=>w.char_type_name==="word");

      for(const w of words){
        if(!w.audio_url)noClip.push(v.verse_key+":"+w.position);
        if(!w.text_uthmani)throw Error(v.verse_key);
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
