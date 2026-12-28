import { arrangeLines } from "./lines";
import { applyIndopak } from "./useIndopak";
import { pageWords } from "./pageMap";
import { afterVerse, audioUrl, clock, formatVerses, plain, positionAt, timeline, verseTiming } from "./reader";

const verses = [{ verse_key:"1:1" }, { verse_key:"1:2" }];
const file = { audio_url:"track.mp3", timestamps:[
  { verse_key:"1:1", timestamp_from:0, segments:[[1,0,100],[2,130,200],[1,215,280]] },
  { verse_key:"1:2", timestamp_from:300, segments:[[1,310,470]] }
] };

test("chapter positions follow playback order through gaps, repeated phrases and seeks",()=>{
  const times=timeline(file,verses);
  expect(positionAt(times,110)).toEqual({verse:1,word:null});
  expect(positionAt(times,130).word).toBe(2);
  expect(positionAt(times,224).word).toBe(1);
  expect(positionAt(times,300)).toEqual({verse:2,word:null});
  expect(positionAt(times,310)).toEqual({verse:2,word:1});
  expect(positionAt(times,157)).toEqual({verse:1,word:2});
});

test("incomplete or mismatched timing never attaches to another verse",()=>{
  expect(timeline(file,verses.slice(1))).toBeNull();
  expect(timeline(file,[...verses].reverse())).toBeNull();
  expect(timeline(null,verses)).toBeNull();
  expect(()=>formatVerses({number:1,versesCount:7},verses,[20])).toThrow();
});

test("verse-only audio uses its own timing format, including missing timings",()=>{
  const t=verseTiming({segments:[[0,1,27,131],[1,2,160,425]]},5);
  expect(positionAt(t,20).word).toBeNull();
  expect(positionAt(t,200)).toEqual({verse:5,word:2});
  expect(positionAt(verseTiming({},7),200)).toEqual({verse:7,word:null});
});

test("range, each-verse counts and endless repeats stop exactly as configured",()=>{
  let plan={from:3,to:5,pass:1,round:1,times:2,each:2,next:3};
  const seq=[];
  while(plan && seq.length<20) {
    seq.push(plan.next);
    plan=afterVerse(plan,plan.next);
  }
  expect(seq).toEqual([3,3,4,4,5,5,3,3,4,4,5,5]);
  expect(afterVerse({from:7,to:7,each:1,pass:1,round:8,times:0},7).next).toBe(7);
});

test("attribution helpers keep references and formatting out of copied prose",()=>{
  expect(plain("A<sup foot_note=12>1</sup> B &amp; C")).toBe("A B & C");
  expect(audioUrl("wbw/sample.mp3",true)).toBe("https://audio.qurancdn.com/wbw/sample.mp3");
  expect(audioUrl("//verses.quran.com/sample.mp3")).toBe("https://verses.quran.com/sample.mp3");
  expect(clock(125.2)).toBe("2:05");
});

test("a printed row can cross ayahs, while enlarged lines reserve space for markers",()=>{
  const words=[{width:30,line:1},{width:20,line:1},{width:12,line:1,end:true},{width:15,line:2}];
  expect(arrangeLines(words,80,1,true).map(l=>l.count)).toEqual([3,1]);
  expect(arrangeLines(words,54,1,false).map(l=>l.count)).toEqual([1,3]);
  for (const width of [32,40,100,320]) {
    const rows=arrangeLines(words,width,0,false);
    expect(rows.every(row=>row.width<=width)).toBe(true);
    expect(rows.reduce((n,r)=>n+r.count,0)).toEqual(4);
  }
});
test("Nastaleeq overlays require the same verse, word count and ordered word IDs",()=>{
  const v={verse_key:"2:1",words:[{id:11},{id:12}]};
  const data=[[11,"a"],[12,"b"]];
  expect(applyIndopak([v],{"2:1":data})[0].words[1].text_indopak_nastaleeq).toBe("b");
  for (const values of [{"1:1":data},{"2:1":data.slice(0,1)},{"2:1":[...data].reverse()}]) {
    expect(applyIndopak([v],values)[0]).toBe(v);
  }
});
test("a newer page map applies only to an exact original word on that page",()=>{
  const word={id:83893,position:5,v2_page:27,code_v2:"\ufcc3",line_number:14};
  expect(pageWords({verse_key:"2:181",words:[word]})[0].line_number).toBe(15);
  expect(pageWords({verse_key:"2:182",words:[word]})[0]).toBe(word);
  expect(pageWords({verse_key:"2:181",words:[{...word,id:99}]})[0].line_number).toBe(14);
});

test("incomplete entries do not displace timed words or linger through silence",()=>{
  const segments=[[1,11615,12855],[1],[2,12855,16180],[2],[1]];
  const times=timeline({audio_url:"track.mp3",timestamps:[
    {verse_key:"1:3",timestamp_from:11680,segments}
  ]},[{verse_key:"1:3"}]);
  for (const track of [times,verseTiming({segments:[[0,1,11615,12855],[1],[1,2,12855,16180],[2]]},3)]) {
    expect(positionAt(track,12000).word).toBe(1);
    expect(positionAt(track,12855).word).toBe(2);
    expect(positionAt(track,16180).word).toBeNull();
    expect(positionAt(track,12000).word).toBe(1);
  }
});

test("verse timestamps keep complete word ranges and accept numeric strings",()=>{
  const verse={words:[1,2,3,4].map(position=>({position}))};
  const track=verseTiming({segments:[["0","1","380","730"],["1","4","740","3082"],
    [0,5,3083,4000],[1,1,4001,4200],[false,2,4200,4300],[2,3,"",5000]]},1,verse);
  expect(positionAt(track,400)).toEqual({verse:1,word:1});
  expect(positionAt(track,730).word).toBeNull();
  expect(positionAt(track,740)).toEqual({verse:1,word:2,through:4});
  expect(positionAt(track,3082).word).toBeNull();
  expect(track[0].segments).toHaveLength(2);
  expect(verseTiming({segments:[[1,10,20]]},1,verse)[0].segments).toHaveLength(0);
});

test("overlapping source timestamps fall back to verse recordings without leaking cues",()=>{
  const [first,second]=file.timestamps;
  expect(timeline({...file,timestamps:[{...first,timestamp_to:1700},second]},verses)).toBeNull();
  expect(timeline({...file,timestamps:[{...first,segments:[[2,250,3000]]},second]},verses)).toBeNull();
  const times=timeline({...file,timestamps:[first,{...second,segments:[[1,260,460]]}]},verses);
  expect(times[1].segments[0][1]).toBe(300);
  expect(positionAt(times,290)).toEqual({verse:1,word:null});
});

test("incomplete cues preserve source positions, skip invalid spans and never fill gaps",()=>{
  const verse={words:[1,2,3].map(position=>({position})).concat({position:4,char_type_name:"end"})};
  const partial=verseTiming({segments:[[0,1,0,40],[1,2,80,40],[2,3,80,100]]},1,verse);
  expect(partial[0].partial).toBe(true);
  expect(positionAt(partial,39).word).toBe(1);
  expect(positionAt(partial,40).word).toBeNull();
  expect(positionAt(partial,79).word).toBeNull();
  expect(positionAt(partial,80).word).toBe(3);
  expect(positionAt(partial,100).word).toBeNull();
  const isolated=verseTiming({segments:[[0,1,5650,7250]]},4,verse);
  expect(positionAt(isolated,6000).word).toBeNull();
  const tied=verseTiming({segments:[[0,1,0,40],[1,3,0,100]]},1,verse);
  expect(tied[0].segments).toHaveLength(0);
  const track=verseTiming({segments:[[0,2,0,75],[2,3,60,100],[0,2,100,140]]},1,verse);
  expect(positionAt(track,59)).toEqual({verse:1,word:1,through:2});
  expect(positionAt(track,60)).toEqual({verse:1,word:3});
  expect(positionAt(track,100)).toEqual({verse:1,word:1,through:2});
});

test("the reader rejects misplaced words, incorrect verse numbers and mismatched end markers",()=>{
  const chapter={number:1,versesCount:1};
  const words=[{position:1,char_type_name:"word",text_uthmani:"بِسْمِ"},{position:2,char_type_name:"end",text_uthmani:"١"}];
  const row={verse_key:"1:1",verse_number:1,text_uthmani:words[0].text_uthmani,words};
  expect(formatVerses(chapter,[row],[])).toHaveLength(1);
  for(const changes of [{verse_number:2},{words:[words[1],words[0]]},{words:[words[0],{...words[1],text_uthmani:"٢"}]}]) {
    expect(()=>formatVerses(chapter,[{...row,...changes}],[])).toThrow();
  }
});
