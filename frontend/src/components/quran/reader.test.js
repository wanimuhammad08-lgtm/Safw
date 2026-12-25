import { afterVerse, audioUrl, clock, formatVerses, plain, positionAt, timeline, verseTiming } from "./reader";

const verses = [{ verse_key:"1:1" }, { verse_key:"1:2" }];
const file = { audio_url:"track.mp3", timestamps:[
  { verse_key:"1:1", timestamp_from:0, segments:[[1,0,100],[2,130,200],[1,215,280]] },
  { verse_key:"1:2", timestamp_from:300, segments:[[1,310,470]] }
] };

test("chapter positions follow playback order through gaps, repeated phrases and seeks",()=>{
  const times=timeline(file,verses);
  expect(positionAt(times,110)).toEqual({verse:1,word:1});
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
