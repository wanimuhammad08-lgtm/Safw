import {formatVerse, loadFootnotes} from "./exportVerse";
import {attachMeanings} from "./reader";

const v={verse_key:"1:1",text_uthmani:"one",text_indopak:"two",translations:[
  {resource_id:20,text:'example<sup foot_note="17">1</sup>'},
  {resource_id:5,text:"other"}
],words:[{position:1,translation:{text:"old"}}]};
const opts={script:"indopak",ids:[20],footnotes:true,reference:true};

test("copy uses selected script, credits, and de-duplicated footnotes",async()=>{
  const get=jest.fn(async()=>"<p>content</p>");
  const notes=await loadFootnotes([v,v],[20],get,new AbortController().signal);
  expect(get).toHaveBeenCalledTimes(1);
  const result=formatVerse(v,opts,{englishName:"Chapter"},[],"",notes);
  expect(result).toBe("two\n\nexample[1]\n— Saheeh International\n[1] content\n\nChapter · Quran 1:1");
  expect(()=>formatVerse(v,opts,{},[],"")).toThrow();
  expect(()=>formatVerse(v,{...opts,ids:[1]}, {},[],"")).toThrow();
});

test("a second word catalog binds only by verse key, language and word position",()=>{
  const page={source:"quran-foundation",language:"fr",verses:{"1:1":{"1":"gloss"}}};
  expect(attachMeanings([v],[page],"fr")[0].words[0].translation.text).toBe("gloss");
  expect(v.words[0].translation.text).toBe("old");
  expect(()=>attachMeanings([v],[page],"sq")).toThrow();
  expect(()=>attachMeanings([v],[],"fr")).toThrow();
});
