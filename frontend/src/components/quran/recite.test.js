import {readFileSync} from "node:fs";
import {join} from "node:path";
import {alignSpeech,inspectPhrase,unconfirmedEnding,listenWithReplay,listenToPage,prefixLength,speechTokens} from "./recite";
import {firstKey,pageFor,pageRows} from "./practicePages";
import {counts} from "./studyData";

const words=["واحد","اثنان","ثلاثة","أربعة","خمسة"].map((form,i)=>({form,key:"1:1",pos:i+1,arabic:form}));
test("separates partial previews, exact phrases and word differences",()=>{
  expect(prefixLength(words,"واحد اثنان أربعة")).toBe(2);
  expect(alignSpeech(words,"واحد اثنان")).toEqual({matches:2,end:2,notes:[]});
  for(const phrase of ["","واحد","سبعة ثمانية","اثنان ثلاثة","واحد اثنان شي","noise","111"])expect(alignSpeech(words,phrase)).toBeNull();
  for(const [text,kind] of [["واحد اثنان أربعة خمسة","Missed word"],["واحد اثنان ستة ثلاثة أربعة خمسة","Extra word"],["واحد اثنان ستة أربعة خمسة","Different word"]]){
    const alignment=alignSpeech(words,text);
    expect(alignment.end).toBe(5);
    expect(alignment.notes.map(x=>x.kind)).toEqual([kind]);
  }
});
test("handles names of opening letters only at their source position",()=>{
  const opening={key:"2:1",pos:1,form:"الم"};
  const rest={key:"2:2",pos:1,form:"ذلك"};
  expect(alignSpeech([opening,rest],"ألف لام ميم").end).toBe(1);
  expect(alignSpeech([{...opening,key:"1:1"},rest],"ألف لام ميم")).toBeNull();
});
test("browser previews are reversible and stopping prevents late recognition",()=>{
  let recorder;
  class Fake{constructor(){recorder=this;}start(){}abort=vi.fn();}
  const onFinal=vi.fn(),onInterim=vi.fn(),onStop=vi.fn();
  const cancel=listenToPage({Recognition:Fake,onFinal,onInterim,onStop});
  const receive=recorder.onresult;
  const result={isFinal:false,0:{transcript:"واحد اثنان",confidence:.96}};
  receive({results:[result]});
  expect(onInterim).toHaveBeenCalledWith("واحد اثنان");
  expect(onFinal).not.toHaveBeenCalled();
  result.isFinal=true;
  receive({results:[result]});receive({results:[result]});
  expect(onFinal).toHaveBeenCalledOnce();
  cancel();receive({results:[result,result]});
  expect(recorder.abort).toHaveBeenCalledOnce();expect(onFinal).toHaveBeenCalledOnce();
});
test("navigation covers all verses and 604 pages",()=>{
  const pages=counts.flatMap((count,i)=>Array.from({length:count},(_,n)=>pageFor((i+1)+":"+(n+1))));
  expect(new Set(pages).size).toBe(604);
  expect(firstKey(1)).toBe("1:1");
  expect(firstKey(2)).toBe("2:1");
  expect(firstKey(604)).toBe("112:1");
});
const dir=process.env.SAFW_PRACTICE_PAGES;
if(dir)test("map every chapter to practice lines and verify all page boundaries",()=>{
  const all=counts.flatMap((_,i)=>JSON.parse(readFileSync(join(dir,(i+1)+".json"),"utf8")));
  const pages=new Map(),verses=new Map();
  for(const row of all){
    const number=row.page_number;
    if(!pages.has(number))pages.set(number,[]);
    pages.get(number).push(row);
    verses.set(row.verse_key,row);
  }
  expect(verses.size).toBe(6236);
  let count=0,failed=[];
  for(let page=1;page<=604;page++){
    const data=pageRows(page,pages.get(page));
    count+=data.words.length;
    for(const row of pages.get(page)){
      const list=data.words.filter(w=>w.key===row.verse_key);
      const text=list.map(w=>w.form).join(" ");
      const result=inspectPhrase(list,text);
      if(result?.count!==list.length)throw Error("Incomplete match "+row.verse_key);
      for(const word of list){
        const expected=[...word.key.split(":"),word.pos].map(v=>String(v).padStart(3,"0")).join("_");
        if(word.audio!=="wbw/"+expected+".mp3")throw Error("Incorrect word position "+word.key);
      }
      if(row.verse_key==="60:1"){
        expect(list[0].form).toBe("يَا أَيُّهَا");
        expect(list[47].form).toBe("السَّبِيلِ");
      }
      if(row.verse_key==="71:2"){
        expect(list[1].form).toBe("يَا قَوْمِ");
        expect(inspectPhrase(list,"قال يا قوم إني لكم نذير مبين")).toEqual({count:6});
      }
      if(!alignSpeech(list,text))failed.push([row.verse_key,speechTokens(text).filter(t=>!/^[ء-ي]+$/u.test(t))]);
    }
  }
  expect(count).toBe(77429);
  expect(failed.slice(0,10)).toEqual([]);
},30000);

test("an uncertain ending cannot change the rendered verse or advance without an anchor",()=>{
  const ending=words.slice(0,2).concat(words.slice(2).map(w=>({...w,key:"1:2"})));
  expect(alignSpeech(ending,"واحد ستة")).toBeNull();
  expect(unconfirmedEnding(ending,"واحد ستة")).toMatchObject({pos:2,heard:"ستة",pending:true});
  expect(unconfirmedEnding(ending,"واحد اثنان")).toBeNull();
  expect(unconfirmedEnding(words,"واحد ستة")).toBeNull();
  expect(alignSpeech(ending,"واحد ستة ثلاثة أربعة")).toMatchObject({matches:3,end:4});
});
test("replay releases a microphone granted after cancellation",async()=>{
  let allow;
  const track={stop:vi.fn()};
  const media=Object.getOwnPropertyDescriptor(navigator,"mediaDevices");
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:()=>new Promise(resolve=>{allow=resolve;})}});
  try{
    const onStop=vi.fn(),ready=vi.fn();
    const pause=listenWithReplay({onStop},ready);
    pause();
    allow({getTracks:()=>[track]});
    await Promise.resolve();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(ready).not.toHaveBeenCalled();
    expect(onStop).toHaveBeenCalledOnce();
  }finally{
    if(media)Object.defineProperty(navigator,"mediaDevices",media);
    else delete navigator.mediaDevices;
  }
});

test("replay finalizes only once, releases the device and hands back local audio",async()=>{
  const track={stop:vi.fn()},ready=vi.fn(),onStop=vi.fn();
  const media=Object.getOwnPropertyDescriptor(navigator,"mediaDevices");
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[track]})}});
  class Recognition{start(){}abort(){}}
  vi.stubGlobal("MediaRecorder",class{
    start(){this.state="recording";}
    stop(){this.state="inactive";this.ondataavailable({data:new Blob(["sample"],{type:"audio/webm"})});this.onstop();}
  });
  try{
    const pause=listenWithReplay({Recognition,onStop},ready);
    await Promise.resolve();pause();pause();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(ready).toHaveBeenCalledOnce();
    expect(ready.mock.calls[0][0].size).toBe(6);
    expect(onStop).toHaveBeenCalledOnce();
  }finally{
    vi.unstubAllGlobals();
    if(media)Object.defineProperty(navigator,"mediaDevices",media);
    else delete navigator.mediaDevices;
  }
});

test("several disagreements in a short speech result never turn into a row of false flags",()=>{
  const list=[...words,...words];
  expect(alignSpeech(list,"ستة اثنان ثلاثة أربعة خمسة واحد اثنان ستة أربعة")).toBeNull();
  expect(alignSpeech(list,"ستة اثنان ثلاثة أربعة خمسة واحد اثنان ستة أربعة خمسة")).toBeNull();
});

test("only the exact prefix counts before the first different, skipped, extra or missing word",()=>{
  for(const [heard,at,kind] of [["واحد اثنان أربعة خمسة",2,"Missed word"],["واحد اثنان ستة ثلاثة أربعة",2,"Extra word"],
    ["واحد ستة ثلاثة أربعة",1,"Different word"],["ستة",0,"Check this word"],["واحد ستة",1,"Check this word"]]){
    expect(inspectPhrase(words,heard)).toMatchObject({count:at,problem:{kind,pos:at+1,expected:words[at].arabic}});
  }
  expect(inspectPhrase(words,"واحد")).toEqual({count:1});
});

const opening=[["2:1",1,"الم"],["2:2",1,"ذلك"],["2:2",2,"الكتاب"]]
  .map(([key,pos,form])=>({form,key,pos,arabic:form}));
const intro="بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
test("allows spacing changes but never fills a missing or different word",()=>{
  const line=["الحمد","لله","رب","العالمين"].map((form,i)=>({key:"1:2",pos:i+1,form,arabic:form}));
  expect(inspectPhrase(line,"الحمدلله ربّ العالمین")).toEqual({count:4});
  expect(inspectPhrase(line,"ال حمد لله رب العالمين")).toEqual({count:4});
  expect(inspectPhrase(line,"الحمد رب العالمين")).toMatchObject({count:1,problem:{expected:"لله"}});
  expect(inspectPhrase(line,"الحمدلله رب العالم")).toMatchObject({count:3,problem:{expected:"العالمين"}});
  expect(inspectPhrase(opening,"أعوذ بالله من الشيطان الرجيم بسم الله الرحمان الرحيم ألف لام ميم ذلك الكتاب",intro,true)).toEqual({count:3});
  expect(inspectPhrase(opening,"أعوذ بالله",intro,true)).toEqual({count:0,carry:"اعوذ بالله"});
});

test("only accepts the complete source opening with optional unnumbered Bismillah",()=>{
  for(const text of ["الم","ألف لام ميم","الف لاميم","ا ل م","ألف لام مِيم","الفلامميم","Alif Lam Meem"]){
    expect(inspectPhrase(opening,intro+" "+text+" ذلك الكتاب",intro)).toEqual({count:3});
  }
  expect(inspectPhrase(opening,"بسم الله",intro)).toEqual({count:0,carry:"بسم الله"});
  expect(inspectPhrase(opening,intro,intro)).toEqual({count:0});
  expect(inspectPhrase(opening,"ألف لام",intro)).toEqual({count:0,carry:"الف لام"});
  expect(inspectPhrase(opening,"ألف لام صاد ذلك الكتاب",intro)).toMatchObject({count:0,problem:{key:"2:1"}});
  expect(inspectPhrase(opening,"ذلك الكتاب",intro)).toMatchObject({count:0,problem:{kind:"Missed word"}});
  for(const key of ["1:1","9:1","2:2"])expect(inspectPhrase([{...opening[0],key}],intro,intro).problem).toBeTruthy();
  expect(inspectPhrase(opening.slice(1),"ألف لام ميم",intro).count).toBe(0);
});

if(dir)test("matches the letter names at every opening in the 114-chapter snapshot",()=>{
  const groups={
    "ألف لام ميم":[2,3,29,30,31,32],"ألف لام ميم صاد":[7],"ألف لام راء":[10,11,12,14,15],
    "ألف لام ميم راء":[13],"كاف هاء ياء عين صاد":[19],"طاء هاء":[20],"طاء سين ميم":[26,28],
    "طاء سين":[27],"ياء سين":[36],"صاد":[38],"حاء ميم":[40,41,42,43,44,45,46],
    "عين سين قاف":[42],"قاف":[50],"نون":[68]
  };
  let total=0;
  for(const [names,numbers] of Object.entries(groups))for(const n of numbers){
    const v=JSON.parse(readFileSync(join(dir,n+".json"),"utf8"))[names==="عين سين قاف"?1:0];
    const list=[{form:v.words[0].text_imlaei,key:v.verse_key,pos:1}];
    expect(inspectPhrase(list,names,intro),v.verse_key).toEqual({count:1});
    let carry="";
    for(const part of names.split(" ")){
      const result=inspectPhrase(list,carry+" "+part,intro);
      expect(result.problem).toBeUndefined();
      carry=result.carry||"";
      expect(result.count).toBe(carry?0:1);
    }
    expect(carry).toBe("");
    total++;
  }
  expect(total).toBe(30);
});
