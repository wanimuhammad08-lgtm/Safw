import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import WordBook from "./WordBook";
import lessons from "./books/words.json";
import recordings from "./books/wordRecordings.json";
import {wordPath} from "./wordAudio";
import clips from "./books/pronunciations.json";

it("maps every exact workbook headword to an isolated MP3 and ships only those clips",()=>{
  expect(Object.keys(clips).sort()).toEqual([...new Set(lessons.map(l=>l.word))].sort());
  const path=join(process.cwd(),"public/word-audio/v1");
  const files=[...new Set(Object.values(clips))].map(id=>id+".mp3");
  expect(readdirSync(path).sort()).toEqual(files.sort());
  for(const file of files){
    expect(file).toMatch(/^\d{3}\.mp3$/);
    const data=readFileSync(join(path,file));
    expect(data[0]).toBe(0xff);
    expect(data[1] & 0xe0).toBe(0xe0);
    expect(data.length).toBeGreaterThan(2000);
    expect(data.length).toBeLessThan(24000);
  }
});

it("uses a reviewed source per lesson, including different endings of the same written form",()=>{
  const audit=readFileSync(join(process.cwd(),"../docs/quran-practice/word-pronunciations.csv"),"utf8").trim().split(/\r?\n/).slice(1);
  expect(audit).toHaveLength(600);
  const pages=process.env.SAFW_PRACTICE_PAGES;
  const chapters=new Map();
  for(const {n,word} of lessons){
    const [number,headword,, ,local,provider,ref,arabic,url,digest]=audit[n-1].split(",");
    expect([number,headword,local]).toEqual([String(n),word,clips[word]+".mp3"]);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
    if(!recordings[n]){
      expect(provider).toBe("Synthesized");
      expect(url).toBe("/word-audio/v1/"+local);
      continue;
    }
    expect(provider).toBe("Quran.com");
    expect(ref).toBe(recordings[n]);
    const [s,v,p]=ref.split(":").map(Number);
    expect(url).toBe("https://audio.qurancdn.com/"+wordPath(s+":"+v,p));
    if(pages){
      if(!chapters.has(s))chapters.set(s,JSON.parse(readFileSync(join(pages,s+".json"),"utf8")));
      const source=chapters.get(s)[v-1].words[p-1];
      expect([source.position,source.char_type_name,source.text_uthmani]).toEqual([p,"word",arabic]);
    }
  }
  expect(lessons[169].word).toBe(lessons[80].word);
  expect(recordings[170]).not.toBe(recordings[81]);
});

it("highlights the selected form in all 601 examples without altering the ayah",()=>{
  for(const {examples} of lessons)for(const {arabic,focus} of examples){
    expect(focus.length).toBeGreaterThan(0);
    for(const position of focus)expect(arabic[position-1]).toMatch(/\p{Script=Arabic}/u);
  }
  // The same unvowelled letters can be a verb and a noun in the same ayah.
  const highlighted=n=>lessons[n-1].examples.map(e=>e.arabic[e.focus[0]-1]);
  expect(highlighted(43)[0]).toContain("عَمِلُ");
  expect(highlighted(344)[0]).toContain("كَذِبً");
  expect(highlighted(484)).toEqual(["ٱلْبَرُّ","ٱلْبَرِّ"]);
});

let root,host,played;
beforeEach(()=>{
  global.IS_REACT_ACT_ENVIRONMENT=true;
  played=[];
  vi.stubGlobal("scrollTo",vi.fn());
  vi.stubGlobal("Audio",class {
    constructor(){played.push(this);}
    play=vi.fn(()=>Promise.resolve());
    pause=vi.fn();
    removeAttribute=vi.fn();
    load=vi.fn();
  });
  host=document.createElement("div");
  document.body.appendChild(host);
  root=createRoot(host);
});
afterEach(()=>{
  act(()=>root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
function show(n){
  act(()=>root.render(<MemoryRouter initialEntries={["/quran/learn?tab=words&word="+n]}><WordBook/></MemoryRouter>));
}
const speaker=()=>host.querySelector(".wb-speak");
const tap=()=>act(()=>speaker().click());

it("plays only the requested headword on tap, then allows stop and replay",()=>{
  show(3); // The example uses a suffixed form of fī.
  expect(host.querySelector("mark").textContent).toContain("فِيهِ");
  expect(played).toHaveLength(0);
  tap();
  expect(played[0].src).toBe("https://audio.qurancdn.com/wbw/002_010_001.mp3");
  expect(played[0].play).toHaveBeenCalledOnce();
  act(()=>played[0].onplaying());
  expect(speaker().ariaLabel).toContain("Stop");
  tap();
  expect(played[0].pause).toHaveBeenCalledOnce();
  tap();
  act(()=>played[1].onended());
  expect(speaker().ariaLabel).toContain("Play");
});

it("stops on lesson change and exit, and ignores a delayed error from a previous clip",()=>{
  show(1);
  tap();
  const fail=played[0].onerror;
  act(()=>host.querySelector('[aria-label="Next word"]').click());
  expect(played[0].pause).toHaveBeenCalledOnce();
  expect(played).toHaveLength(1);
  tap();
  act(()=>fail());
  expect(played[1].src).toBe("https://audio.qurancdn.com/wbw/002_255_001.mp3");
  expect(host.querySelector('[role="alert"]')).toBeNull();
  act(()=>root.render(null));
  expect(played[1].pause).toHaveBeenCalledOnce();
});

it("never silently substitutes a synthetic clip for a remote recording",()=>{
  show(600);
  expect(host.textContent).toContain("Quran.com · 16:67 · Word 2");
  tap();
  expect(played[0].src).toBe("https://audio.qurancdn.com/wbw/016_067_002.mp3");
  act(()=>played[0].onerror());
  expect(played).toHaveLength(1);
  act(()=>host.querySelector('[role="alert"] button').click());
  expect(played[1].src).toBe("/word-audio/v1/600.mp3");
});

it("handles a failed play without falling back to a full verse",async()=>{
  show(11);
  expect(host.textContent).toContain("Synthesized Arabic");
  await act(async()=>{
    tap();
    played[0].onerror();
  });
  expect(played).toHaveLength(1);
  expect(host.querySelector('[role="alert"]').textContent).toContain("retry");
  tap();
  expect(played[1].src).toBe("/word-audio/v1/011.mp3");
  expect(host.querySelector('[role="alert"]')).toBeNull();
});
