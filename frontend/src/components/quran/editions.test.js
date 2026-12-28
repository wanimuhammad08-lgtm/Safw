import { currentEditions, qurancom } from "../../lib/qurancom";
import { quran } from "../../lib/api";
vi.mock("../../lib/api",()=>({quran:{readerTranslations:vi.fn(),readerInfo:vi.fn()}}));

test("translations use exact verse keys and keep the requested edition order",async()=>{
  const rows=[1,2].map(n=>({verse_key:"1:"+n,translations:[{resource_id:20,text:"original"}]}));
  const newer={resource_id:1120,text:"newer translation"};
  quran.readerTranslations.mockResolvedValueOnce({source:"quran-foundation",verses:{
    "1:2":[newer,{resource_id:3,text:"unrequested"}],"2:1":[newer]
  }});
  const result=await currentEditions(rows,["1120","20"],1,1);
  expect(result[0].translations).toEqual(rows[0].translations);
  expect(result[1].translations).toEqual([{...newer,source:"quran-foundation"},...rows[1].translations]);

  expect(quran.readerTranslations).toHaveBeenCalledTimes(1);
});

test("a current translation retains its provider and falls back only for the missing verse",async()=>{
  const rows=[1,2].map(n=>({verse_key:"1:"+n,translations:[{resource_id:20,text:"earlier"}]}));
  quran.readerTranslations.mockResolvedValueOnce({source:"quran-foundation",verses:{
    "1:1":[{resource_id:20,text:"updated"}]
  }});
  const result=await currentEditions(rows,[20],1,1);
  expect(result[0].translations[0]).toEqual({source:"quran-foundation",resource_id:20,text:"updated"});
  expect(result[1].translations[0]).toEqual(rows[1].translations[0]);
});

test("chapter summaries reject silent provider language or chapter fallbacks",async()=>{
  const input={chapter_id:2,language:"ur",source:"test",provider:"quran-foundation",text:"test"};
  quran.readerInfo.mockResolvedValue(input);
  await expect(qurancom.chapterSummary(2,"ur")).resolves.toEqual(input);
  await expect(qurancom.chapterSummary(2,"ar")).rejects.toThrow();
  await expect(qurancom.chapterSummary(3,"ur")).rejects.toThrow();
});

test("current word records require matching IDs and respect the selected language",async()=>{
  const words=[{id:10,position:1,text_uthmani:"old",translation:{language_name:"english",text:"old"}},
    {id:11,position:2,text_uthmani:"old",translation:{language_name:"urdu",text:"original"}}];
  const rows=[{verse_key:"1:1",words}];
  const request=async id=>{
    quran.readerTranslations.mockResolvedValueOnce({source:"quran-foundation",verses:{},
      words:{"1:1":[[10,"updated","current"],[id,"updated","current"]]}});
    return (await currentEditions(rows,[20],1,1))[0].words;
  };
  expect(await request(42)).toEqual(words);
  const result=await request(11);
  expect(result[0].text_uthmani).toBe("updated");
  expect(result[0].translation.text).toBe("current");
  expect(result[1].translation.text).toBe("original");
});
