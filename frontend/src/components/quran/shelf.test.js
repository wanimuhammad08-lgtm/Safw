import {readFileSync} from "node:fs";
import {join} from "node:path";
import {plain} from "./reader";
import {editions,checkIndex,ruleSegments,traceWords} from "./digital";
import {rules,sciences,stories} from "./guideIndex";
import {counts,validKey} from "./studyData";
import words from "./frequent.json";
it("checks all 600 ranked examples against valid verse addresses",()=>{
  expect(words.length).toBe(600);
  const distinct=new Set();
  words.forEach(([word,meaning,key,position,count],i)=>{
    if(!word || !meaning || !validKey(key) || !(position>0) || !(count>0) || i && words[i-1][4]<count) throw Error(key);
    distinct.add(word.replace(/[\p{M}ـ]/gu,""));
  });
  expect(distinct.size).toBe(600);
});
it("accepts only a complete keyed edition, regardless of response order",()=>{
  const rows=counts.flatMap((n,i)=>Array.from({length:n},(_,j)=>({verse_key:(i+1)+":"+(j+1),resource_id:831,text:"sample"})));
  expect(checkIndex(rows.slice().reverse(),831).size).toBe(6236);
  for(const bad of [rows.slice(1),[...rows.slice(1),rows[1]],[{...rows[0],resource_id:19},...rows.slice(1)],
    [{...rows[0],text:" "},...rows.slice(1)],[{...rows[0],verse_key:"2:287"},...rows.slice(1)]]){
    expect(()=>checkIndex(bad,831)).toThrow();
  }
});
it("all 19 stories and six chapters point to real ranges",()=>{
  expect(stories.length).toEqual(19);
  expect(sciences.length).toEqual(6);
  expect(new Set(rules.map(row=>row[0])).size).toBe(rules.length);
  for(const [,page,s,a,b] of [...stories,...sciences]){
    expect(page>0 && b>=a && validKey(s+":"+a) && validKey(s+":"+b)).toBe(true);
  }
});
it("keeps pause marks with words on the tracing sheet",()=>{
  expect(traceWords("۞ ا ۖ ب ۚ")).toEqual(["۞ ا ۖ","ب ۚ"]);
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
    for(const [tag] of rules)if(markup.includes("<tajweed class="+tag+">"))available.add(tag);
  }
  expect(available.size).toBe(rules.length);
  expect(unavailable.filter(ref=>ref!=="32:3")).toEqual([]);
  const verses=read("tracing");
  expect(verses.length).toBe(6236);
  for(const [s,n,body] of verses){
    const words=traceWords(body);
    if(!words.length || words.join(" ")!==body.trim().replace(/\s+/g," "))throw Error(s+":"+n);
  }
},30000);
