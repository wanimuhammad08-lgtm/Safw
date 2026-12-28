import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import ReaderPanels from "./ReaderPanels";
import { TranslationPreview } from "./SettingsSidebar";
import { WordTip } from "./Words";
import { useReaderHeader, ModeIcon, PageArrows } from "./ReaderChrome";
import { quran } from "../../lib/api";
import { defaults } from "./reader";
import { qurancom } from "../../lib/qurancom";

vi.mock("../../context/AuthContext",()=>({useAuth:()=>({session:null})}));
vi.mock("../../lib/api",()=>({quran:{
  study:vi.fn(),
  places:vi.fn().mockResolvedValue([null,"1:2",null]),
  place:vi.fn().mockResolvedValue("1:1"),
}}));
vi.mock("../../lib/qurancom",()=>({qurancom:{
  chapterSummary:vi.fn().mockResolvedValue({source:"source",text:"summary"}),
  chapterInfo:vi.fn().mockResolvedValue({source:"other",text:"other summary"}),
  tafsir:vi.fn().mockResolvedValue({resource_name:"edition",text:"commentary"})
}}));
let host,root;
beforeEach(()=>{
  global.IS_REACT_ACT_ENVIRONMENT=true;
  vi.stubGlobal("ResizeObserver",class {observe(){} disconnect(){}});
  host=document.createElement("div");
  document.body.appendChild(host);
  root=createRoot(host);
});
afterEach(()=>{
  act(()=>root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
const chapter={number:1,englishName:"Al-Fatihah",versesCount:7};
const verses=[1,2].map(n=>({verse_number:n,verse_key:"1:"+n,words:[],translations:[],page_number:1,juz_number:1,hizb_number:1}));
function Example({kind,missing=false}){
  const [panel,set]=useState({kind,n:1});
  const [prefs,save]=useState(missing?{...defaults,tafsir:91}:defaults);
  const tafsirs=[{id:91,name:"Al-Sa’di",language_name:"arabic"},{id:16,name:"Al-Muyassar",language_name:"arabic"},{id:169,name:"English edition",language_name:"english"},{id:160,name:"Urdu edition",language_name:"urdu"}];
  return panel?<ReaderPanels {...{chapter,chapters:[chapter],panel,verses:missing?[{...verses[0],verse_key:"16:64"}]:verses,prefs,tafsirs,save}}
    pinned={[]} noteStore={{}} open={(kind,n)=>set({kind,n})} close={()=>set(null)}/>:<span>Closed</span>;
}
const render=kind=>act(async()=>{root.render(<MemoryRouter><Example kind={kind}/></MemoryRouter>);});
const control=label=>document.querySelector('[aria-label="'+label+'"]');
const click=label=>act(async()=>{control(label).click();});
test("study stays centered, changes verse and retains the chosen edition",async()=>{
  await render("tafsir");
  const sheet=document.querySelector("[role=dialog]");
  expect(sheet.classList.contains("qr-study-sheet")).toBe(true);
  expect(sheet.querySelector(".qr-study-passage details")).toBeNull();
  expect(control("Play 1:1")).toBeTruthy();
  expect(control("Bookmark 1:1")).toBeTruthy();
  await act(async()=>{
    const lang=control("Tafsir language");
    lang.value="urdu";
    lang.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await click("Next ayah");
  expect(control("Play 1:2")).toBeTruthy();
  expect(document.querySelector("[role=dialog]")).toBe(sheet);
  expect(qurancom.tafsir).toHaveBeenLastCalledWith(160,"1:2");
  expect(control("Tafsir language").value).toBe("urdu");
  expect(control("Study resources").textContent).toContain("Related verses");
  expect(control("Study resources").textContent).not.toContain("Qira");
});
test("Surah Info can be dismissed without leaving the reader locked",async()=>{
  await render("info");
  const sheet=document.querySelector('[role="dialog"].qr-study-sheet.qr-info-panel');
  expect(sheet.querySelector("h2").textContent).toBe("Surah Info");
  expect(sheet.querySelectorAll(".qr-study-scroll")).toHaveLength(1);
  expect(document.querySelector(".qr-study-dim")).toBeTruthy();
  expect(qurancom.chapterSummary).toHaveBeenCalledWith(1,"en");
  await click("Close panel");
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,30));});
  expect(host.textContent).toBe("Closed");
  expect(document.querySelector("[role=dialog]")).toBeNull();
});

test("page bookmarks use one expandable centered dialog and update only the selected slot",async()=>{
  await render("places");
  const dialog=document.querySelector(".qr-places-panel");
  expect(dialog.querySelector("h2").textContent).toBe("Save Page 1");
  expect(dialog.querySelectorAll(".qr-place-main")).toHaveLength(1);
  await click("All reading bookmarks");
  expect(dialog.querySelectorAll(".qr-place-main")).toHaveLength(3);
  await act(async()=>dialog.querySelector(".qr-place-main").click());
  expect(quran.place).toHaveBeenCalledWith(1,{surah:1,ayah:1},expect.any(Object));
  expect(dialog.textContent).toContain("Placed here");
  expect(dialog.textContent).toContain("1:2");
  await act(async()=>dialog.querySelector(".qr-place-manage").click());
  await act(async()=>dialog.querySelector('[data-slot="1"] .qr-place-edit button').click());
  expect(quran.place).toHaveBeenLastCalledWith(2,{surah:1,ayah:1},expect.any(Object));
  expect(dialog.querySelector('[data-slot="0"]').textContent).toContain("Placed here");
  quran.place.mockResolvedValueOnce(null);
  await click("Clear Reading Bookmark 2");
  expect(quran.place).toHaveBeenLastCalledWith(2,null,expect.any(Object));
  expect(dialog.textContent).not.toContain("1:2");
});

function HeaderProbe({locked}) {
  useReaderHeader(locked);
  return ["verse","reading","arabic","translation"].map(mode=><ModeIcon key={mode} mode={mode}/>);
}
test("the logo and reading controls share one scroll state across quick reversals and locks",async()=>{
  const html=document.documentElement;
  const height=Object.getOwnPropertyDescriptor(html,"scrollHeight");
  Object.defineProperty(html,"scrollHeight",{configurable:true,value:4000});
  function scroll(y) {
    vi.stubGlobal("scrollY",y);
    window.dispatchEvent(new Event("scroll"));
    return html.dataset.readerHeader;
  }
  try {
    scroll(0);
    await act(async()=>root.render(<HeaderProbe locked={false}/>));
    expect(host.querySelectorAll("svg rect")).toHaveLength(4);
    expect(scroll(45)).toBe("start");
    expect(scroll(65)).toBe("compact");
    expect(scroll(300)).toBe("compact");
    expect(scroll(270)).toBe("compact");
    expect(scroll(240)).toBe("full");
    expect(scroll(210)).toBe("full");
    expect(scroll(214)).toBe("full");
    expect(scroll(250)).toBe("compact");
    await act(async()=>root.render(<HeaderProbe locked/>));
    expect(scroll(140)).toBe("compact");
    await act(async()=>root.render(<HeaderProbe locked={false}/>));
    expect(scroll(40)).toBe("start");
    expect(scroll(55)).toBe("start");
    expect(scroll(60)).toBe("compact");
    expect(scroll(0)).toBe("start");
    await act(async()=>root.render(null));
    expect(html.dataset.readerHeader).toBeUndefined();
  } finally {
    if(height) Object.defineProperty(html,"scrollHeight",height);
    else delete html.scrollHeight;
  }
});

test("translation feedback opens the exact public verse without sending private data",async()=>{
  await render("feedback");
  const link=document.querySelector('[role="dialog"] a');
  expect(link.href).toBe("https://quran.com/1/1");
  expect(link.rel).toContain("noreferrer");
  expect(link.target).toBe("_blank");
});

test("arrows stop at passage boundaries and only standalone pages change routes",()=>{
  const range=vi.fn();
  const scrollTo=vi.fn();
  vi.stubGlobal("scrollTo",scrollTo);
  const logo=document.createElement("header");
  logo.className="sf-site-header";
  Object.defineProperty(logo,"offsetHeight",{value:53});
  host.before(logo);
  const reader={querySelector:selector=>selector===".qr-bar"?{offsetHeight:53}:true};
  const area={current:{closest:()=>reader,querySelector:vi.fn(()=>({getBoundingClientRect:()=>({top:500})}))}};
  vi.stubGlobal("matchMedia",()=>({matches:true}));
  const show=(page,numbers,unit="surah")=>act(()=>root.render(
    <PageArrows pages={numbers.map(page=>({page}))} {...{unit,page,range,area}}/>
  ));
  show(1,[1]);
  expect(host.querySelectorAll("button")).toHaveLength(0);
  show(2,[2,3,4]);
  expect(control("Previous page")).toBeNull();
  control("Next page").click();
  expect(area.current.querySelector).toHaveBeenCalledWith('[data-page="3"]');
  expect(scrollTo).toHaveBeenCalledWith({top:411,behavior:"instant"});
  show(3,[2,3,4]);
  control("Previous page").click();
  expect(scrollTo).toHaveBeenLastCalledWith({top:358,behavior:"instant"});
  logo.remove();
  expect(host.querySelectorAll("button")).toHaveLength(2);
  show(4,[2,3,4,4],"juz");
  expect(control("Next page")).toBeNull();
  expect(range).not.toHaveBeenCalled();
  show(3,[3],"page");
  control("Previous page").click();
  expect(range).toHaveBeenCalledWith("page",2);
  show(604,[604],"page");
  expect(control("Next page")).toBeNull();
});

test("playback replaces a hovered word and survives automatic scroll",()=>{
  const container={current:host};
  act(()=>root.render(<><WordTip container={container} prefs={{...defaults,playTip:true}}/>
    <button data-word="1" data-meaning="first"/><button data-word="2" data-meaning="second"/></>));
  const [first,second]=host.querySelectorAll("[data-word]");
  const bubble=control("Open word study");
  for(const word of [first,second]) word.getBoundingClientRect=()=>({top:200,left:100,width:50,bottom:230});
  first.dispatchEvent(new Event("pointerover",{bubbles:true}));
  expect(bubble.textContent).toBe("first");
  host.dispatchEvent(new CustomEvent("reciting",{detail:second}));
  window.dispatchEvent(new Event("scroll"));
  first.dispatchEvent(new Event("pointerover",{bubbles:true}));
  expect(bubble.textContent).toBe("second");
  expect(bubble.hidden).toBe(false);
  host.dispatchEvent(new CustomEvent("reciting"));
  expect(bubble.hidden).toBe(true);
});

test("published questions render emphasis without treating provider text as HTML",async()=>{
  quran.study.mockResolvedValueOnce({verse:"1:1",kind:"answers",source:"quran-foundation",
    items:[{id:"test",title:"Question (*term*)",body:"**Title** with <img> text"}]});
  await render("answers");
  const answer=document.querySelector(".qr-answer");
  expect(answer.querySelector("summary em").textContent).toBe("term");
  expect(answer.querySelector("strong").textContent).toBe("Title");
  expect(answer.textContent).toContain("with <img> text");
  expect(answer.querySelector("img")).toBeNull();
});

test("a timed phrase shows all its word meanings in reading order",()=>{
  const container={current:host};
  act(()=>root.render(<><WordTip container={container} prefs={{...defaults,playTip:true}}/>
    <button data-word="1" data-meaning="first"/><button data-word="2" data-meaning="second"/></>));
  const words=host.querySelectorAll("[data-word]");
  for(const el of words) {
    el.getBoundingClientRect=()=>({top:200,left:100,width:50,bottom:230});
    el.className="qr-word spoken";
  }
  host.dispatchEvent(new CustomEvent("reciting",{detail:words[0]}));
  expect(control("Open word study").textContent).toBe("first second");
});

test("player speed is adjustable in place and the tooltip shortcut opens Word by Word",async()=>{
  await render("playback");
  const speed=document.querySelector(".qr-speed select");
  await act(async()=>{
    speed.value="1.25";
    speed.dispatchEvent(new Event("change",{bubbles:true}));
  });
  expect(speed.value).toBe("1.25");
  expect(document.querySelector(".qr-tip-options")).toBeNull();
  const toggle=[...document.querySelectorAll("label")].find(el=>el.textContent.includes("Word tooltip"));
  await act(async()=>toggle.querySelector("input").click());
  await act(async()=>document.querySelector(".qr-tip-options").click());
  expect(document.querySelector("[role=dialog]").textContent).toContain("Below each word");
});

test("a source gap offers another named tafsir on exactly the same verse",async()=>{
  qurancom.tafsir.mockRejectedValueOnce(new Error("unavailable"));
  await act(async()=>root.render(<MemoryRouter><Example kind="tafsir" missing/></MemoryRouter>));
  const notice=document.querySelector(".qr-missing-study");
  expect(notice.textContent).toContain("Al-Sa’di has no published entry on Quran.com for 16:64");
  await act(async()=>notice.querySelector("button").click());
  expect(qurancom.tafsir).toHaveBeenLastCalledWith(16,"16:64");
  expect(document.querySelector(".qr-missing-study")).toBeNull();
  expect(document.querySelector(".qr-commentary").textContent).toContain("commentary");
});

test("translation preview follows verse order, layout and size without live footnote controls",()=>{
  const rows=[1,2,3].map(n=>({verse_number:n,verse_key:"1:"+n,translations:[
    {resource_id:20,text:"item"+n+'<sup foot_note="9">1</sup>'}
  ]}));
  for (const layout of ["lines","text","justified"]) {
    act(()=>root.render(<TranslationPreview rows={rows} editions={[]} draft={{...defaults,translationSize:24,layout}}/>));
    expect(host.querySelectorAll(".qr-reading."+layout+" .qr-passage")).toHaveLength(3);
    expect(host.querySelector(".qr-sample-text").style.getPropertyValue("--translation-size")).toBe("24px");
    expect(host.textContent).toMatch(/1\. item1.*2\. item2.*3\. item3/);
    expect(host.querySelector("button")).toBeNull();
  }
});

test("a shared preview shows the shared range once",()=>{
  const muyassar={label:"37:1–4",item:{resource_id:1014,text:"shared"}};
  const rows=[1,2,3].map(n=>({verse_number:n,verse_key:"37:"+n,translations:[],muyassar}));
  act(()=>root.render(<TranslationPreview rows={rows} editions={[]} draft={{...defaults,translations:[1014]}}/>));
  expect(host.querySelectorAll(".qr-passage")).toHaveLength(1);
  expect(host.textContent).toContain("37:1–4 shared");
});
