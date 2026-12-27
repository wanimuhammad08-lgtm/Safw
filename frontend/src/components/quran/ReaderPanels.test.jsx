import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import ReaderPanels from "./ReaderPanels";
import { quran } from "../../lib/api";
import { defaults } from "./reader";
import { qurancom } from "../../lib/qurancom";

vi.mock("../../context/AuthContext",()=>({useAuth:()=>({session:null})}));
vi.mock("../../lib/api",()=>({quran:{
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
  expect(control("Study resources").textContent).not.toContain("Qira");
});
test("Surah Info can be dismissed without leaving the reader locked",async()=>{
  await render("info");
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
