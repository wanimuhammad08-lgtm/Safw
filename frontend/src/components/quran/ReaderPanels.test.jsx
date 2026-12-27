import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import ReaderPanels from "./ReaderPanels";
import { defaults } from "./reader";
import { qurancom } from "../../lib/qurancom";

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
function Example({kind}){
  const [panel,set]=useState({kind,n:1});
  const [prefs,save]=useState(defaults);
  const tafsirs=[{id:169,name:"English edition",language_name:"english"},{id:160,name:"Urdu edition",language_name:"urdu"}];
  return panel?<ReaderPanels {...{chapter,chapters:[chapter],panel,verses,prefs,tafsirs,save}}
    pinned={[]} noteStore={{}} open={(kind,n)=>set({kind,n})} close={()=>set(null)}/>:<span>Closed</span>;
}
const render=kind=>act(async()=>{root.render(<MemoryRouter><Example kind={kind}/></MemoryRouter>);});
const control=label=>document.querySelector('[aria-label="'+label+'"]');
const click=label=>act(async()=>{control(label).click();});
test("study stays centered, changes verse and retains the chosen edition",async()=>{
  await render("tafsir");
  expect(document.querySelector("[role=dialog]").classList.contains("qr-centered")).toBe(true);
  await act(async()=>{
    const lang=control("Tafsir language");
    lang.value="urdu";
    lang.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await click("Next ayah");
  expect(qurancom.tafsir).toHaveBeenLastCalledWith(160,"1:2");
  expect(control("Tafsir language").value).toBe("urdu");
  expect(control("Study resources").textContent).toContain("Related verses");
});
test("Surah Info can be dismissed without leaving the reader locked",async()=>{
  await render("info");
  expect(qurancom.chapterSummary).toHaveBeenCalledWith(1,"en");
  await click("Close panel");
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,30));});
  expect(host.textContent).toBe("Closed");
  expect(document.querySelector("[role=dialog]")).toBeNull();
});
