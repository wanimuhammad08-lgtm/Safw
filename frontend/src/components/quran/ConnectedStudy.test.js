// @vitest-environment node
import {validKey,counts,adjacent,approvedEdges,checkedWord,wordDigest,emptyStudy,validateStudy,putStudy,mergeStudy} from "./studyData";
import {recordRecall,patterns} from "./memory";
import {reconcileStudy} from "./useStudy";
import {currentSource,journeyItem,journeyKey,journeySteps} from "./studyData";
vi.mock("../../lib/supabase",()=>({supabase:null}));

test("old study data loads without losing notes, and skipped passages stay distinct from completed ones",()=>{
  const old={v:1,words:{},desks:{},notes:{"1:1:tr-20":{body:"sample",at:1}}};
  const data=validateStudy(old);
  const a=journeyKey(1,1,3,"1:1","1:3"), b=journeyKey(1,1,3,"1:4","1:4");
  data.journey[b]={state:"skipped",at:5,added:3};
  data.journey[a]={state:"done",at:8,added:2};
  expect(journeySteps(validateStudy(data)).map(x=>x[1].state)).toEqual(["done","skipped"]);
  const other=emptyStudy();
  other.journey[a]={at:10,deleted:true};
  const result=mergeStudy(data,other);
  expect(result.notes).toEqual(old.notes);
  expect(journeySteps(result).map(x=>x[0])).toEqual([b]);
  expect(journeyItem("1/1/3/1:3/1:2")).toBeNull();
  expect(journeyItem("1/1/3/1:1/1:8")).toBeNull();
  data.journey[a].cursor="1:2";
  expect(validateStudy(JSON.parse(JSON.stringify(data))).journey[a].cursor).toBe("1:2");
  data.journey[a].cursor="1:4";
  expect(()=>validateStudy(data)).toThrow();
});

test("the exact source group and both passage endpoints are required to resume",()=>{
  const step=journeyItem("1/1/3/1:1/1:3");
  const group={id:3,title:"test",spans:[["1:1","1:3"]]};
  const data={source:"quran-foundation",authority:"example",items:[group]};
  expect(currentSource(data,step)).toBe(group);
  expect(currentSource({...data,authority:""},step)).toBeNull();
  expect(currentSource({...data,items:[]},step)).toBeNull();
  expect(currentSource(data,{...step,end:"1:2"})).toBeNull();
});

test("canonical adjacency crosses all 114 chapters exactly once",()=>{
  expect(counts).toHaveLength(114);
  const keys=counts.flatMap((length,i)=>Array.from({length},(_,n)=>[i+1,n+1].join(":")));
  expect(keys).toHaveLength(6236);
  for(const [i,k] of keys.entries()){
    expect(adjacent(k,-1)).toBe(keys[i-1]||null);
    expect(adjacent(k,1)).toBe(keys[i+1]||null);
  }
  for(const k of ["0:1","1:8","02:4","2:287","114:7","115:1","2:1:1",null])expect(validKey(k)).toBe(false);
});
test("only labeled matching one-hop edges survive",()=>{
  const row={id:"2:30",end:"2:33",relation:"test",arabic:"example"};
  const response={source:"quran-foundation",verse:"2:35",kind:"related",items:[
    row,row,{...row,id:"2:35"},{...row,id:"1:1",relation:""},{...row,id:"1:8"},{...row,id:"2:34",end:"2:5"}]};
  expect(approvedEdges(response,"2:35")).toEqual([row]);
  expect(()=>approvedEdges(response,"2:36")).toThrow();
  expect(()=>approvedEdges({...response,source:"test"},"2:35")).toThrow();
});
test("vocabulary rejects changed glosses, duplicates and mismatched positions",async()=>{
  const item={id:1,key:"1:1",position:1,form:"test",meaning:"example",verse:"fixture"};
  const record={id:1,digest:await wordDigest(item)};
  const data={items:[item],source:"quran-foundation",edition:59};
  expect(await checkedWord(data,"1:1:1",record)).toEqual(item);
  for(const patch of [{edition:20},{items:[item,item]},{items:[{...item,position:2}]},{items:[{...item,meaning:"changed"}]}]){
    await expect(checkedWord({...data,...patch},"1:1:1",record)).rejects.toThrow();
  }
});
test("ratings collapse within a session and undo restores the prior state",()=>{
  const start=1770000000000, now=start+7200000;
  let data;
  const snapshots=[];
  for(const at of [start,start+10,start+3600000,now]){
    const item={at,rating:"Good"};
    recordRecall(item,data,true);
    data=item;snapshots.push(item);
  }
  const key="2:35";
  expect(patterns({[key]:snapshots[2]},now)).toEqual([]);
  expect(patterns({[key]:data},now)[0].hints).toBe(3);
  expect(patterns({[key]:{...data,dismissedAt:now}},now)).toEqual([]);
  expect(patterns({[key]:data},now+91*86400000)).toEqual([]);
  expect(patterns({[key]:{...data,deleted:true}},now)).toEqual([]);
});
test("cited notes validate references and reject stale changes",()=>{
  const d=emptyStudy();
  putStudy(d,"notes","1:1:tf-169",null,{body:"my note"});
  expect(validateStudy(d)).toBe(d);
  expect(()=>putStudy(d,"notes","1:1:tf-169",null,{body:"stale"})).toThrow();
  putStudy(d,"notes","1:8:tf-169",null,{body:"invalid"});
  expect(()=>validateStudy(d)).toThrow();
});
test("two clients converge after conflict while preserving removals",async()=>{
  const a=emptyStudy(),b=emptyStudy();
  a.notes["1:1:tr-20"]={at:1,body:"first"};
  b.notes["1:1:tr-20"]={at:2,deleted:true};
  a.notes["2:1:tf-169"]={at:3,body:"second"};
  b.desks.recent={key:"2:1",at:4,left:"tr-20",right:"tf-169"};
  let remote=b,local=a,calls=0;
  const api={read:async()=>({revision:calls,activity:remote}),write:async(_,value)=>{
    if(!calls++)return false;
    remote=value;return true;
  }};
  await reconcileStudy(api,()=>local,d=>{local=d;},()=>true);
  expect(calls).toBe(2);
  expect(local).toEqual(mergeStudy(a,b));
  expect(local).toEqual(remote);
  expect(mergeStudy(a,b)).toEqual(mergeStudy(b,a));
  expect(local.notes["1:1:tr-20"].deleted).toBe(true);
});
