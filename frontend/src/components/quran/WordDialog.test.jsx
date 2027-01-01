import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import WordDialog from "./WordDialog";
import { defaults } from "./reader";
import ReaderRail from "./ReaderRail";

let host,root;
beforeEach(()=>{
  global.IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("ResizeObserver",class { observe(){} disconnect(){} });
  host=document.createElement("div");
  document.body.appendChild(host);
  root=createRoot(host);
});
afterEach(()=>{
  act(()=>root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const chapter={number:1,englishName:"Al-Fatihah"};
const verses=[{verse_number:1,verse_key:"1:1",page_number:1,translations:[],words:[1,2].map(position=>({
  char_type_name:"word",position,translation:{text:"token "+position},audio_url:"wbw/001_001_00"+(position+1)+".mp3"
}))}];

test("word study selects the requested word on mount, then moves the highlight and plays the selected audio",()=>{
  const sample=vi.fn();
  const props={panel:{n:1,word:1},chapter,chapters:[chapter],verses,
    prefs:{...defaults,font:"qpc"},status:{},player:{current:{sample}},saved:new Set(),notes:{},editions:[]};
  act(()=>root.render(<MemoryRouter><WordDialog {...props}/></MemoryRouter>));
  const selected=()=>document.querySelector(".qr-inspect .selected-word")?.dataset.word;
  expect(selected()).toBe("1");
  act(()=>document.querySelector('[aria-label="Next word"]').click());
  expect(selected()).toBe("2");
  expect(sample).toHaveBeenCalledWith("wbw/001_001_002.mp3");
  expect(document.querySelector('[aria-label="Next word"]').disabled).toBe(true);
});

test("desktop navigation exposes direct surah links, verse jumps, juz and page controls",()=>{
  const go=vi.fn();
  const props={chapters:[chapter,{number:2,englishName:"Al-Baqarah",numberOfAyahs:286}],chapter,verses,here:verses[0],go,notes:{},noteStore:{},saved:new Set(["1:1"])};
  function Rail() {
    const [tab,select]=useState("Surah");
    return <ReaderRail {...{...props,tab,select}}/>;
  }
  act(()=>root.render(<MemoryRouter><Rail/></MemoryRouter>));
  expect(host.querySelector("a").getAttribute("href")).toBe("/quran/1");
  const choose=tab=>act(()=>Array.from(host.querySelectorAll(".qr-rail-tabs button")).find(b=>b.textContent===tab).click());
  expect([...host.querySelectorAll(".qr-rail-tabs button")].map(el=>el.textContent))
    .toEqual(["Surah","Verse","Juz","Page","Hizb","Search"]);
  expect(host.textContent).not.toContain("Ctrl K");
  choose("Search");
  expect(host.querySelector('[aria-label="Search Quran"]')).toBeTruthy();
  expect(host.textContent).not.toContain("Saved");
  choose("Verse");
  act(()=>host.querySelector(".qr-rail-list.compact button").click());
  expect(go).toHaveBeenCalledWith(1,1);
  act(()=>host.querySelectorAll(".qr-verse-chapter button")[1].click());
  act(()=>host.querySelector('[aria-label="Go to Verse 255"]').click());
  expect(go).toHaveBeenCalledWith(2,255);
  choose("Juz");
  expect(host.querySelectorAll(".qr-rail-list button")).toHaveLength(30);
  choose("Hizb");
  expect(host.querySelectorAll(".qr-rail-list button")).toHaveLength(60);
  choose("Page");
  expect(host.querySelectorAll(".qr-rail-list button")).toHaveLength(604);
});

test("verse study opens without a preselected word and remains inside the current page",()=>{
  const pin=vi.fn();
  const props={panel:{kind:"inspect",n:1},chapter,chapters:[chapter],verses,
    prefs:{...defaults,font:"qpc"},status:{},player:{current:{}},saved:new Set(),notes:{},editions:[],pin,first:1,last:1};
  act(()=>root.render(<MemoryRouter><WordDialog {...props}/></MemoryRouter>));
  const dialog=document.querySelector(".qr-inspect");
  expect(dialog.textContent).toContain("Verse study · 1:1");
  expect(dialog.querySelector(".qr-word-nav")).toBeNull();
  expect(dialog.querySelector('[aria-label="Next ayah"]').disabled).toBe(true);
  act(()=>dialog.querySelector('[aria-label="Pin verse"]').click());
  expect(pin).toHaveBeenCalledWith(["1:1"]);
  expect(dialog.querySelector('[data-action="tafsir"]')).toBeTruthy();
});
