import {readFileSync} from "node:fs";
import {join} from "node:path";
import {plain} from "./reader";
import {editions,checkIndex,ruleSegments} from "./digital";
import {counts} from "./studyData";
const ruleTags=["ham_wasl", "slnt", "idgham_mutajanisayn", "idgham_mutaqaribayn", "ghunnah", "ikhafa", "iqlab", "idgham_ghunnah", "idgham_wo_ghunnah", "ikhafa_shafawi", "idgham_shafawi", "laam_shamsiyah", "madda_normal", "madda_permissible", "madda_obligatory", "madda_necessary", "qalaqah"];
it("accepts only a complete keyed edition, regardless of response order",()=>{
  const rows=counts.flatMap((n,i)=>Array.from({length:n},(_,j)=>({verse_key:(i+1)+":"+(j+1),resource_id:831,text:"sample"})));
  expect(checkIndex(rows.slice().reverse(),831).size).toBe(6236);
  for(const bad of [rows.slice(1),[...rows.slice(1),rows[1]],[{...rows[0],resource_id:19},...rows.slice(1)],
    [{...rows[0],text:" "},...rows.slice(1)],[{...rows[0],verse_key:"2:287"},...rows.slice(1)]]){
    expect(()=>checkIndex(bad,831)).toThrow();
  }
});
it("handles nested annotations and drops malformed examples",()=>{
  const input="<tajweed class=outer>a<tajweed class=inner>b</tajweed>c</tajweed>d";
  expect(ruleSegments(input,"outer")).toEqual([["a",true],["b",true],["c",true],["d",false]]);
  expect(ruleSegments(input,"inner").filter(([,yes])=>yes)).toEqual([["b",true]]);
  for(const bad of ["a>b","<x>","</tajweed>","<tajweed class=x>"])expect(ruleSegments(bad,"x")).toBeNull();
});

const snapshot=process.env.SAFW_GUIDE_SNAPSHOTS;
if(snapshot)it("checks the study and download source snapshots across all 114 surahs",()=>{
  const read=name=>JSON.parse(readFileSync(join(snapshot,name+".json"),"utf8"));
  for(const id of [20,...editions.map(([key])=>key)]){
    const tr=checkIndex(read("translations-"+id).translations,id);
    for(const [ref,value] of tr)if(!plain(value).trim())throw Error(id+" "+ref);
  }
  const styles=checkIndex(read("verses-code_v2").verses,"v2");
  expect(new Set([...styles.values()].map(([page])=>page)).size).toEqual(604);
  expect(checkIndex(read("verses-indopak").verses,"indopak").size).toBe(6236);
  const annotations=checkIndex(read("verses-uthmani_tajweed").verses,"rules");
  const unavailable=[],available=new Set();
  for(const [key,markup] of annotations){
    const parts=ruleSegments(markup,"");
    if(!parts){unavailable.push(key);continue;}
    if(parts.map(([v])=>v).join("")!==markup.replace(/<[^>]+>/g,""))throw Error(key);
    for(const tag of ruleTags)if(markup.includes("<tajweed class="+tag+">"))available.add(tag);
  }
  expect(available.size).toBe(ruleTags.length);
  expect(unavailable.filter(ref=>ref!=="32:3")).toEqual([]);
},30000);
