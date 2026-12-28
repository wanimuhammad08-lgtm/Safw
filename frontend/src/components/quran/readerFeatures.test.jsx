import VersePage from "./VersePage";
import { defaults } from "./reader";
import { act } from "react";
import { createRoot } from "react-dom/client";
import VoiceSearch, { spokenQuery } from "./VoiceSearch";
import { printedLayout } from "./lines";
import { addTime, dayKey, readerKey, readLog, streak } from "./readingLog";
import { useBookmarks } from "../../lib/bookmarks";
import { upsertRemoteBookmark } from "../../lib/syncBookmarks";

let owner;
vi.mock("../../context/AuthContext",()=>({useAuth:()=>({user:owner?{id:owner}:null})}));
vi.mock("../../lib/syncBookmarks",async (original)=>({...await original(),upsertRemoteBookmark:vi.fn()}));

let host,root;
beforeEach(()=>{
  global.IS_REACT_ACT_ENVIRONMENT=true;
  host=document.createElement("div");
  document.body.appendChild(host);
  root=createRoot(host);
  localStorage.clear();
});
afterEach(()=>{
  act(()=>root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("preserves printed line count and baseline for late fonts across phone and desktop sizes",()=>{
  for(const width of [280,345,380,500,570]) {
    const words=Array.from({length:150},(_,i)=>({line:1+Math.floor(i/10),width:45+i%10}));
    const a=printedLayout(words,width,28,false);
    const b=printedLayout(words.map(w=>({...w,width:w.width*.6})),width,28,true);
    expect(a.rows.map(r=>r.start)).toEqual(b.rows.map(r=>r.start));
    expect(a.rows).toHaveLength(15);
    expect(a.step).toEqual(b.step);
    for(const r of a.rows) expect(r.width*a.size/28+(r.count-1)*a.gap).toBeLessThanOrEqual(width);
  }
});

it("normalizes only spoken references",()=>{
  expect(spokenQuery("Surah 2 verse 255.")).toBe("2:255");
  expect(spokenQuery("سورة ٢ آية ٢٥٥")).toBe("2:255");
  expect(spokenQuery("mercy")).toBe("mercy");
});

function voice() {
  const onText=vi.fn();
  let mic;
  vi.stubGlobal("SpeechRecognition",class {
    constructor(){mic=this;}
    start=vi.fn();
    stop=vi.fn();
    abort=vi.fn();
  });
  act(()=>root.render(<VoiceSearch value="" onText={onText}/>));
  act(()=>host.querySelector("button").click());
  expect(mic).toBeUndefined();
  act(()=>host.querySelectorAll("button")[1].click());
  return {mic,onText};
}

it("only returns final transcripts and releases the microphone",()=>{
  const {mic,onText}=voice();
  const result=[{transcript:"mercy"}];
  act(()=>mic.onresult({results:[result],resultIndex:0}));
  expect(onText).not.toHaveBeenCalled();
  result.isFinal=true;
  act(()=>mic.onresult({results:[result],resultIndex:0}));
  expect(onText).toHaveBeenCalledWith("mercy");
  expect(mic.abort).toHaveBeenCalledOnce();
  expect(mic.onresult).toBeNull();
});
it("keeps typed input available after denial",()=>{
  const {mic,onText}=voice();
  act(()=>mic.onerror({error:"not-allowed"}));
  expect(host.textContent).toContain("denied");
  expect(onText).not.toHaveBeenCalled();
});
it("aborts a stalled session",()=>{
  vi.useFakeTimers();
  const {mic}=voice();
  act(()=>vi.advanceTimersByTime(15000));
  expect(mic.abort).toHaveBeenCalledOnce();
  expect(host.textContent).toContain("timed out");
});
it("cancels on navigation",()=>{
  const {mic}=voice();
  act(()=>root.render(null));
  expect(mic.abort).toHaveBeenCalledOnce();
});
it("does not count missed goals and keeps history private by account",()=>{
  const now=new Date(2026,0,1,12);
  const place={surah:1,n:1};
  let log=addTime({goal:1,days:[]},new Date(2025,11,31,12),60,place);
  log=addTime(log,now,58,place);
  expect(streak(log.days,now)).toBe(1);
  log=addTime(log,now,2,place);
  expect(log.days[0].key).toBe(dayKey(now));
  expect(streak(log.days,now)).toBe(2);
  expect(streak(log.days,new Date(2026,0,3,12))).toBe(0);
  localStorage.setItem(readerKey("activity","A"),JSON.stringify(log));
  expect(readLog("A")).toEqual(log);
  expect(readLog("B").days).toEqual([]);
  expect(readLog().days).toEqual([]);
});
it("groups saved verses across collections without changing the bookmark or sharing between owners",()=>{
  let state;
  function Demo(){state=useBookmarks();return null;}
  owner="A";
  act(()=>root.render(<Demo/>));
  act(()=>state.toggle("ayahs",{id:"1:1"}));
  act(()=>state.organizeAyah("1:1","Study"));
  act(()=>state.organizeAyah("1:1","Review"));
  act(()=>state.organizeAyah("1:1","Study"));
  expect(upsertRemoteBookmark).toHaveBeenLastCalledWith("A","ayahs","1:1",{id:"1:1",collections:["Review"]});
  owner="B";
  act(()=>root.render(<Demo/>));
  expect(state.data.ayahs).toHaveLength(0);
  expect(state.organizeAyah("1:1","Other")).toBe(false);
});

it("keeps the same Arabic verse anchors, word buttons and folio before intersection",async()=>{
  vi.stubGlobal("IntersectionObserver",class { observe(){} disconnect(){} });
  vi.stubGlobal("ResizeObserver",class { observe(){} disconnect(){} });
  const verse={verse_key:"3:1",verse_number:1,id:1,page_number:50,translations:[],
    words:[{position:1,char_type_name:"word",line_number:3}]};
  const view=eager=><VersePage prefs={{...defaults,mode:"arabic"}} list={[verse]} eager={eager}/>;
  await act(async()=>root.render(view(false)));
  const anchor=host.querySelector("[data-ayah-row]");
  const word=host.querySelector("[data-word]");
  expect(word).toBeTruthy();
  expect(host.querySelector(".qr-folio").textContent).toBe("50");
  await act(async()=>root.render(view(true)));
  expect(host.querySelector("[data-ayah-row]")).toBe(anchor);
  expect(host.querySelector("[data-word]")).toBe(word);
});
