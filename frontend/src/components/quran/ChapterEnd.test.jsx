import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import ChapterEnd from "./ChapterEnd";

function render(number,englishName) {
  const host=document.createElement("div");
  const root=createRoot(host);
  const chapters=[{englishName:"Al-Fatihah"},{englishName:"Al-Baqarah"}];
  global.IS_REACT_ACT_ENVIRONMENT=true;
  act(()=>root.render(<MemoryRouter><ChapterEnd chapter={{number,englishName}} chapters={chapters}/></MemoryRouter>));
  const links=[...host.querySelectorAll("a")].map(a=>[a.textContent,a.getAttribute("href")]);
  act(()=>root.unmount());
  return links;
}

test("chapter ending links to the next chapter and the opening Ibn Kathir commentary inside Safw",()=>{
  expect(render(1,"Al-Fatihah")).toEqual([
    ["Next Surah: Al-Baqarah","/quran/2"],
    ["Tafsir of Surah Al-Fatihah","/quran/1#ayah=1&study=tafsir&edition=169"],
    ["Read again","/quran/1"]
  ]);
});
test("the last chapter keeps commentary, previous and replay without a 115th chapter",()=>{
  expect(render(114,"An-Nas").map(([,url])=>url)).toEqual([
    "/quran/114#ayah=1&study=tafsir&edition=169","/quran/113","/quran/114"
  ]);
});
