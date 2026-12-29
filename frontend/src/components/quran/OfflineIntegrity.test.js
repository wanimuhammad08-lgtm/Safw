// @vitest-environment node
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";

const source=await readFile(new URL("../../../public/offline/store.js",import.meta.url),"utf8");
const {verified}=await import(/* @vite-ignore */ "data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
function fixture(changes={}){
  const bytesData=Buffer.from(JSON.stringify({source:"quran-foundation",edition:20,surah:1,
    verses:[["1:1","test","translation"]],...changes}));
  return {s:1,count:1,english:true,bytesData,bytes:bytesData.length,sha256:createHash("sha256").update(bytesData).digest("hex")};
}
it("checks download integrity before storage and display",async()=>{
  expect((await verified(fixture())).surah).toBe(1);
  const damaged=fixture();
  damaged.bytesData[0]=0;
  await expect(verified(damaged)).rejects.toThrow();
  for(const change of [{source:"other"},{edition:19},{surah:2},{verses:[]},
    {verses:[["1:2","test","translation"]]},{verses:[["1:1","test",""]]}]){
    await expect(verified(fixture(change))).rejects.toThrow();
  }
});
