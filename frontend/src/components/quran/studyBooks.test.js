import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {it,expect} from "vitest";
import {inspectPhrase} from "./recite";
import {validKey} from "./studyData";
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
it("opens directly to 19 stories with intact printed page anchors and balanced punctuation",()=>{
  expect(book).toHaveLength(19);
  expect(book[0].title).toContain("Habil and Qabil");
  expect(book[18].title).toBe("Owners of the Elephant");
  let page=7;
  for(const {start,paragraphs,notes,anchors} of book){
    expect(start).toBe(page);
    page+=anchors.length;
    expect(anchors.every(anchor=>paragraphs[anchor])).toBe(true);
    const contents=paragraphs.join(" ");
    expect(contents).not.toMatch(/islambasics\.com|[{}»]|[,][,.;]|\s[.,]|\ufffd/i);
    expect(contents.match(/[¹²]/g)?.length || 0).toBe(notes.length);
    for(const [left,right] of ["()","[]"]){
      let depth=0;
      for(const ch of contents){
        if(ch===left)depth++;
        if(ch===right && --depth<0)throw Error("Extra bracket on story starting at "+start);
      }
      expect(depth).toBe(0);
    }
  }
  expect(page).toBe(111);
  expect(book.flatMap(story=>story.notes)).toHaveLength(11);
});
it("keeps corrected references, headwords and translations in the digital edition",()=>{
  for(const [n,ref] of [[78,"30:29"],[90,"109:4"],[219,"2:28"],[290,"4:64"],[336,"2:245"],
    [409,"12:30"],[418,"8:48"],[439,"32:18"],[489,"53:28"],[541,"21:91"]]){
    expect(words[n-1].examples[0].ref).toBe(ref);
  }
  for(const n of [93,177,523,551,564]){
    const lesson=words[n-1];
    expect(lesson.examples[0].arabic).toContain(lesson.word);
  }
  for(const {examples} of words)for(const e of examples){
    expect(e.roman).not.toMatch(/\[aga|\[o |\.iron |mittl |ghamdeen/);
    expect(e.english).not.toMatch(/\b(?:Hez|oron|Itis|aood|upi|iti|Thamad)\b|\.z\b|,[;:]/);
  }
});
const snapshot=process.env.SAFW_GUIDE_SNAPSHOTS;
if(snapshot)it("uses the credited Quran Foundation text where the print edition conflicts",()=>{
  for(const [id,field,numbers] of [[831,"roman",[188,412,439]],[20,"english",[90]]]){
    const {translations}=JSON.parse(readFileSync(join(snapshot,"translations-"+id+".json"),"utf8"));
    for(const n of numbers){
      const item=words[n-1].examples[0];
      const source=translations.find(t=>t.verse_key===item.ref);
      expect(item[field]).toBe(source.text.replace(/<sup.*?<\/sup>/g,""));
    }
  }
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
