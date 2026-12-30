import {checkedRange,matchedEnd,startFollowing} from "./follow";

const words=["واحد","اثنان","ثلاثة","أربعة"].map((token,i)=>({
  token:token.replace("أ","ا"),id:i+1,pos:i+1,key:"1:1",form:token
}));
const input=(transcript,confidence=0.95,isFinal=true)=>({isFinal,0:{transcript,confidence}});
const data={source:"quran-foundation",script:"imlaei",words};
afterEach(()=>vi.useRealTimers());
test("only complete consecutive provider positions and distinct IDs can be selected",()=>{
  expect(checkedRange(data,1,1,1)).toEqual(words);
  expect(checkedRange(data,1,1,2)).toBeNull();
  for(const bad of [words.slice(1),[words[0],words[2]],[words[0],{...words[1],id:1}]]){
    expect(checkedRange({...data,words:bad},1,1,1)).toBeNull();
  }
});
test("holds on noise, partial speech, repeats, gaps, unsupported confidence and wrong order",()=>{
  for(const value of [input(""),input("واحد"),input("واحد اثنان",0.1),input("واحد اثنان",1,false),
    input("اثنان ثلاثة"),input("واحد ثلاثة"),input("واحد واحد اثنان"),input("واحد اثنان",NaN),input("background noise")]){
    expect(matchedEnd(words,0,value)).toBe(0);
  }
  expect(matchedEnd([...words,...words],0,input("واحد اثنان"))).toBe(0);
  expect(matchedEnd(words,0,input("وَاحِد، اثنان"))).toBe(2);
  expect(matchedEnd(words,2,input("ثلاثة اربعة"))).toBe(4);
});
function begin(local=false){
  let mic;
  class Fake {
    constructor(){mic=this;}
    start=vi.fn();
    abort=vi.fn();
  }
  const onPosition=vi.fn(),onStop=vi.fn();
  const stop=startFollowing({Recognition:Fake,initial:0,words,local,onPosition,onStop});
  return {mic,onPosition,onStop,stop};
}
test("accepts each final event once, stops at the end and ignores late callbacks",()=>{
  const {mic,onStop,onPosition}=begin();
  const fire=mic.onresult,results=[input("واحد اثنان")];
  fire({resultIndex:0,results});
  fire({resultIndex:0,results});
  results.push(input("ثلاثة أربعة"));
  fire({resultIndex:1,results});
  fire({resultIndex:0,results});
  expect(onPosition.mock.calls).toEqual([[0,2],[2,4]]);
  expect(mic.abort).toHaveBeenCalledOnce();
  expect(onStop).toHaveBeenCalledOnce();
});
test("on-device mode cannot fall back to cloud speech",()=>expect(()=>begin(true)).toThrow());
test("silence, denied permission, uncertainty, timeout and background close the active session",()=>{
  vi.useFakeTimers();
  for(const end of [mic=>mic.onerror({error:"no-speech"}),mic=>mic.onerror({error:"not-allowed"}),
    mic=>mic.onresult({resultIndex:0,results:[input("ثلاثة أربعة")]}),
    ()=>window.dispatchEvent(new Event("pagehide")),()=>vi.advanceTimersByTime(120000)]){
    const {mic,stop,onStop,onPosition}=begin();
    end(mic);
    expect(mic.abort).toHaveBeenCalledOnce();
    stop();
    expect(onStop).toHaveBeenCalledOnce();
    expect(onPosition).not.toHaveBeenCalled();
  }
});
test("holds a single word between final results and can finish on the last word",()=>{
  const {mic,onPosition,onStop}=begin();
  const results=[input("واحد")];
  mic.onresult({resultIndex:0,results});
  expect(onPosition).not.toHaveBeenCalled();
  results.push(input("اثنان ثلاثة"));
  mic.onresult({resultIndex:1,results});
  results.push(input("أربعة"));
  mic.onresult({resultIndex:2,results});
  expect(onPosition.mock.calls).toEqual([[0,3],[3,4]]);
  expect(onStop).toHaveBeenCalledOnce();
});
test("a low confidence word cannot complete a buffered phrase",()=>{
  const {mic,onPosition,onStop}=begin();
  mic.onresult({resultIndex:0,results:[input("واحد"),input("اثنان",0.2)]});
  expect(onPosition).not.toHaveBeenCalled();
  expect(onStop).toHaveBeenCalledOnce();
});
