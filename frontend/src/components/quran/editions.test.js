import { supplement } from "../../lib/qurancom";
import { quran } from "../../lib/api";
jest.mock("../../lib/api",()=>({quran:{readerTranslations:jest.fn()}}));

test("translations use exact verse keys and keep the requested edition order",async()=>{
  const rows=[1,2].map(n=>({verse_key:"1:"+n,translations:[{resource_id:20,text:"original"}]}));
  const newer={resource_id:1120,text:"supplement"};
  quran.readerTranslations.mockResolvedValueOnce({source:"quran-foundation",verses:{
    "1:2":[newer,{resource_id:3,text:"unrequested"}],"2:1":[newer]
  }});
  const result=await supplement(rows,["1120","20"],1,1);
  expect(result[0].translations).toEqual(rows[0].translations);
  expect(result[1].translations).toEqual([newer,...rows[1].translations]);
  expect(await supplement(rows,[20],1,1)).toBe(rows);
  expect(quran.readerTranslations).toHaveBeenCalledTimes(1);
});
