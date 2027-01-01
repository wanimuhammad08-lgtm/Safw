import {readFileSync} from "node:fs";
import {join} from "node:path";
import {act} from "react";
import {createRoot} from "react-dom/client";
import {MemoryRouter} from "react-router-dom";

const {mic}=vi.hoisted(()=>({mic:{}}));
vi.mock("../../lib/api",()=>({API:"/api"}));
vi.mock("../../context/AuthContext",()=>({useAuth:()=>null}));
vi.mock("./Words",()=>({usePageFont:()=>""}));
vi.mock("../../lib/qurancom",()=>({qurancom:{
  chapters:async()=>[],recitationPage:async page=>{
    if(mic.fetchPage)return mic.fetchPage(page);
    if(page===2)return ["الم","ذلك الكتاب لا ريب فيه هدى للمتقين","الذين","والذين","أولئك"].map((line,i)=>({
      verse_key:"2:"+(i+1),page_number:2,words:[...line.split(" "),""].map((v,j)=>({
        text_uthmani:v||String(i+1),position:j+1,id:2000+i*10+j,line_number:i+1,char_type_name:v?"word":"end"
      }))
    }));
    const count=page===1?7:page===2?5:0;
    return Array.from({length:count},(_,i)=>({
      verse_key:page+":"+(i+1),page_number:page,
      words:["واحد","اثنان","ثلاثة","أربعة","خمسة",""].map((v,j)=>({
        text_uthmani:v||String(i+1),position:j+1,id:page*1000+i*10+j,line_number:i+1,
        char_type_name:j===5?"end":"word"
      }))
    }));
  }
}}));

let root,host;
const click=async name=>{
  const btn=[...host.querySelectorAll("button")].find(b=>(b.getAttribute("aria-label")||b.textContent)===name);
  expect(btn, name).toBeTruthy();
  await act(async()=>btn.click());
};
const send=async (phrase,final=true,confidence=.97)=>{
  const part={0:{transcript:phrase,confidence},isFinal:final};
  await act(async()=>mic.active.onresult({results:[...mic.results,part]}));
  if(final)mic.results.push(part);
};
beforeEach(async()=>{
  mic.active=undefined;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  vi.stubGlobal("Audio",class{
    constructor(src){this.src=src;}
    play=vi.fn(()=>{mic.correct=this.src;return Promise.resolve();});
    pause=vi.fn();
  });
  vi.stubGlobal("SpeechRecognition",class{
    start(){mic.active=this;mic.results=[];}
    abort=vi.fn();
  });
  vi.stubGlobal("ResizeObserver",class{observe(){}disconnect(){}});
  Object.defineProperty(document,"fonts",{value:{ready:Promise.resolve()},configurable:true});
  Object.defineProperty(document,"hidden",{value:false,configurable:true});
  HTMLDialogElement.prototype.showModal=vi.fn();
  HTMLDialogElement.prototype.close=vi.fn();
  Element.prototype.scrollIntoView=vi.fn();
  vi.stubGlobal("scrollTo",vi.fn());
  const {default:Follow}=await import("./FollowReader.jsx");
  host=document.createElement("div");document.body.appendChild(host);
  root=createRoot(host);
  await act(async()=>root.render(<MemoryRouter><Follow/></MemoryRouter>));
});
afterEach(()=>{
  act(()=>root.unmount());host.remove();
  delete mic.fetchPage;
  delete document.fonts;delete document.hidden;
  vi.unstubAllGlobals();
});
test("keeps markers, previews interim text, reviews and restores a mismatch without saving the transcript",async()=>{
  expect(host.querySelectorAll(".covered")).toHaveLength(35);
  expect(host.querySelectorAll(".end")).toHaveLength(7);
  await click("Start listening");
  await send("واحد اثنان",false);
  expect(host.querySelectorAll(".tentative")).toHaveLength(2);
  expect(host.querySelector(".rc-heard").textContent).toContain("واحد اثنان");
  await send("واحد اثنان ستة أربعة خمسة");
  expect(host.querySelectorAll(".covered")).toHaveLength(32);
  expect(host.querySelector(".correction").textContent).toBe("ثلاثة");
  expect(mic.active.abort).toHaveBeenCalledOnce();
  expect(host.querySelector(".rc-correct").textContent).toContain("ستة");
  expect(host.querySelector(".rc-text").textContent).not.toContain("ستة");
  await click("Review · 1");
  expect(mic.active.abort).toHaveBeenCalled();
  expect(host.querySelector("dialog").textContent).toContain("ستة");
  await click("Dismiss");await click("Restore");await click("Close");
  expect(host.textContent).toContain("Review · 1");
  expect(JSON.stringify(localStorage)).not.toContain("ستة");
});
test("hands off at the next page without running a second microphone",async()=>{
  await click("Start listening");
  const same=mic.active;
  for(let i=0;i<7;i++)await send("واحد اثنان ثلاثة أربعة خمسة");
  expect(host.textContent).toContain("Page 2");
  expect(mic.active).toBe(same);
  await send("ألف لام ميم ذلك");
  expect(host.querySelectorAll(".covered")).toHaveLength(9);
  await send("الكتاب لا",true,.1);
  expect(host.querySelectorAll(".covered")).toHaveLength(7);
  expect(mic.active.abort).not.toHaveBeenCalled();
  await send("فيه هدى",true,.2);
  expect(host.querySelector(".correction").textContent).toBe("ريب");
  expect(host.textContent).toContain("Review · 0 + ?");
});

test("pauses at an uncertain ending, then retries only the remaining word",async()=>{
  await click("Start listening");
  await send("واحد اثنان ثلاثة أربعة ستة");
  expect(host.querySelector(".correction").textContent).toBe("خمسة");
  expect(host.textContent).toContain("Review · 0 + ?");
  expect(mic.active.abort).toHaveBeenCalledOnce();
  await click("Start listening");
  await send("خمسة");
  expect(host.querySelectorAll(".covered")).toHaveLength(30);
  expect(host.querySelector(".rc-correct")).toBeNull();
});
test("a cancelled pointer gesture does not start the microphone",async()=>{
  vi.useFakeTimers();
  try{
    const btn=host.querySelector(".rc-mic");
    await act(async()=>btn.dispatchEvent(new MouseEvent("pointerdown",{bubbles:true,button:0})));
    await act(async()=>btn.dispatchEvent(new MouseEvent("pointercancel",{bubbles:true})));
    await act(async()=>vi.advanceTimersByTime(800));
    expect(mic.active).toBeUndefined();
  }finally{vi.useRealTimers();}
});
test("a hint remains in view without moving the recitation cursor",async()=>{
  const scroll=Element.prototype.scrollIntoView;
  scroll.mockClear();
  await click("Reveal next word");
  expect(scroll).toHaveBeenCalled();
  const hint=host.querySelector(".hinted");
  expect(scroll.mock.contexts.at(-1)).toBe(hint);
  expect(hint.getAttribute("aria-current")).toBe("step");
  await click("Reveal next ayah");
  expect(scroll.mock.contexts.at(-1)).toBe(host.querySelectorAll(".hinted")[4]);
  expect(host.querySelector('[aria-current="step"]')).toBe(hint);
});

test("Baqarah waits through split speech results, fills above and echoes below on one tap",async()=>{
  await click("Next page");
  await click("Start listening");
  const active=mic.active;
  await send("ألف",true,.73);
  expect(host.querySelector(".rc-heard").textContent).toContain("ألف");
  expect(host.querySelector(".rc-correct")).toBeNull();
  await send("لام",true,.72);
  expect(host.querySelector(".rc-text .current").textContent).toBe("الم");
  await send("ميم ذلك",false);
  expect(host.querySelectorAll(".tentative")).toHaveLength(2);
  expect(host.querySelector(".rc-heard").textContent).toContain("ألف لام ميم ذلك");
  await send("ميم ذلك الكتاب");
  expect(host.querySelector(".rc-text .current").textContent).toBe("لا");
  expect(host.querySelector(".rc-heard").textContent).toContain("ألف لام ميم ذلك الكتاب");
  expect(active.abort).not.toHaveBeenCalled();
  await click("Stop listening");
  expect(active.abort).toHaveBeenCalledOnce();
  await click("Start listening");
  expect(host.querySelector(".rc-heard").textContent).not.toContain("الكتاب");
});

test("a browser with zero confidence follows a prefix and plays only the first missed word",async()=>{
  await click("Next page");
  await click("Start listening");
  await send("الف لام ميم ذلك الكتاب لا ريب هدى للمتقين",false,0);
  expect(host.querySelectorAll(".tentative")).toHaveLength(5);
  expect(host.querySelector(".rc-checking").textContent).toContain("فيه");
  expect(mic.active.abort).not.toHaveBeenCalled();
  await send("الف لام ميم ذلك الكتاب لا ريب هدى للمتقين",true,0);
  expect(host.querySelector(".correction").textContent).toBe("فيه");
  expect(host.textContent).toContain("Review · 0 + ?");
  expect(mic.correct).toBe("https://audio.qurancdn.com/wbw/002_002_005.mp3");
  expect(mic.active.abort).toHaveBeenCalledOnce();
  await click("Start listening");
  await send("فيه هدى للمتقين",true,0);
  expect(host.querySelector(".current").textContent).toBe("الذين");
});

test("interim speech can correct itself and stopping retains the last matched words",async()=>{
  await click("Start listening");
  await send("واحد ثلاثة أربعة",false);
  expect(host.querySelector(".rc-checking")).not.toBeNull();
  await send("واحد اثنان ثلاثة",false);
  expect(host.querySelector(".rc-checking")).toBeNull();
  await click("Stop listening");
  expect(host.querySelector(".current").textContent).toBe("أربعة");
  expect(host.querySelectorAll(".tentative")).toHaveLength(0);
  expect(host.querySelector(".rc-summary").textContent).toContain("100% matched");
  await click("Start listening");
  await send("أربعة ستة",false);
  await act(async()=>mic.active.onend());
  expect(host.querySelector(".correction").textContent).toBe("خمسة");
  expect(host.textContent).toContain("Review · 0 + ?");
});

test("elapsed time freezes on correction and counts only active listening on retry",async()=>{
  vi.useFakeTimers();
  try{
    await click("Start listening");
    await act(async()=>vi.advanceTimersByTime(3100));
    await send("واحد ثلاثة أربعة");
    expect(host.querySelector("time").textContent).toBe("00:03");
    await act(async()=>vi.advanceTimersByTime(6000));
    await click("Start listening");
    await act(async()=>vi.advanceTimersByTime(2100));
    await send("اثنان ثلاثة",false);
    await click("Stop listening");
    expect(host.querySelector("time").textContent).toBe("00:05");
  }finally{vi.useRealTimers();}
});

test("a single unclear word shows a reversible prompt, never a recorded mistake",async()=>{
  await click("Start listening");
  vi.useFakeTimers();
  try{
    await send("ستة",false,0);
    expect(host.querySelector(".rc-checking")).toBeNull();
    await act(async()=>vi.advanceTimersByTime(800));
    expect(host.querySelector(".rc-checking").textContent).toContain("واحد");
    await send("واحد",true,.2);
    expect(host.querySelector(".rc-checking")).toBeNull();
    expect(host.querySelector(".current").textContent).toBe("اثنان");
    expect(host.textContent).toContain("Review · 0");
  }finally{vi.useRealTimers();}
});

test("a mobile engine can replace its result list and omit confidence",async()=>{
  await click("Next page");
  await click("Start listening");
  for(const transcript of ["ألف","لام","ميم","ذلك","الكتاب لا"]){
    await act(async()=>mic.active.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript}}]}));
  }
  expect(host.querySelector(".current").textContent).toBe("ريب");
  expect(mic.active.abort).not.toHaveBeenCalled();
});

const snapshots=process.env.SAFW_PRACTICE_PAGES;
if(snapshots)test("a direct 2:1 start uses a late 1:1 response during the same listening session",async()=>{
  const chapter=n=>JSON.parse(readFileSync(join(snapshots,n+".json"),"utf8"));
  const baqarah=chapter(2);
  let finish;
  const late=new Promise(resolve=>{finish=resolve;});
  mic.fetchPage=page=>page===1?late:baqarah.filter(v=>v.page_number===page);
  // Load with a cold page cache as on a direct visit.
  vi.resetModules();
  const {default:Follow}=await import("./FollowReader.jsx");
  await act(async()=>root.render(<MemoryRouter><Follow reference="2:1"/></MemoryRouter>));
  await click("Start listening");
  await act(async()=>finish(chapter(1)));
  await send("بسم الله");
  await send("الرحمن الرحيم ألف",true,.72);
  await send("لام ميم",true,.74);
  expect(host.querySelector(".current").getAttribute("aria-label")).toBe("Hint for 2:2, word 1");
  await send("ذلك الكتاب لا ريب فيه هدى للمتقين");
  expect(host.querySelector(".current").getAttribute("aria-label")).toBe("Hint for 2:3, word 1");
  expect(host.querySelector(".rc-heard").textContent).toContain("ذلك الكتاب");
  expect(mic.active.abort).not.toHaveBeenCalled();
});
