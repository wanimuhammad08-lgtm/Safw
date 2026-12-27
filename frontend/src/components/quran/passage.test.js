import { juzData } from "../../lib/juz";
import { Recitation } from "./Recitation";
import { groupPages, passageBounds, sliceChapter } from "./passage";

test("the page manifest selects exact ayahs without renumbering them",()=>{
  const bounds=passageBounds("page",40,["2:246","2:247","2:248"]);
  const rows=Array.from({length:286},(_,i)=>({verse_number:i+1,page_number:40}));
  const section=sliceChapter({number:2},rows,bounds);
  expect(section.visible.map(v=>v.verse_number)).toEqual([246,247,248]);
  expect(groupPages([section],0)[0].list[0]).toBe(rows[245]);
  expect(section.verses).toBe(rows);
});
test("boundaries include adjacent chapters and the last verse",()=>{
  expect(passageBounds("juz",1)).toEqual([1,1,2,141]);
  expect(passageBounds("hizb",60)).toEqual([87,1,114,6]);
  expect(passageBounds("juz",30)).toEqual([78,1,114,6]);
  expect(()=>passageBounds("page",605,[])).toThrow();
  expect(()=>passageBounds("page",10,[])).toThrow();
  expect(()=>passageBounds("hizb",0)).toThrow();
});
test("all 60 half-juz boundaries agree with the enclosing juz",()=>{
  for(let n=1;n<=30;n++) {
    expect(passageBounds("juz",n)).toEqual([
      ...passageBounds("hizb",2*n-1).slice(0,2),...passageBounds("hizb",2*n).slice(2)
    ]);
  }
});

test("the Juz picker and the independent Hizb catalogue agree on the opening verse",()=>{
  for(const {id,surahs,ayah} of juzData) {
    expect(passageBounds("juz",id).slice(0,2)).toEqual([surahs[0],ayah]);
  }
});

test("playing and seeking on a page respect the displayed ayah boundaries",()=>{
  const times=Array.from({length:286},(_,i)=>({start:i*1000,n:i+1,segments:[]}));
  const player=Object.assign(Object.create(Recitation.prototype),{
    options:()=>({first:246,last:248,verses:times}),
    state:"paused",track:{times},times,audio:{},load(){},update(){}
  });
  player.start(247);
  expect(player.plan.to).toBe(248);
  player.seek(0);
  expect(player.n).toBe(246);
  expect(player.plan.from).toBe(246);
  player.seek(285);
  expect(player.n).toBe(248);
});
