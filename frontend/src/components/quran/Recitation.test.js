import { Recitation } from "./Recitation";
import { qurancom } from "../../lib/qurancom";

vi.mock("../../lib/qurancom",()=>({qurancom:{chapterAudio:vi.fn(),verseAudio:vi.fn()}}));

const file = {
  audio_url:"https://verses.quran.com/test.mp3",
  timestamps:[{verse_key:"1:1",timestamp_from:0,segments:[[1,0,90]]},{verse_key:"1:2",timestamp_from:100,segments:[[1,100,160]]}]
};
function make(reciter=7) {
  const audio = { play:vi.fn().mockResolvedValue(), pause:vi.fn(), readyState:4, duration:0.2, currentTime:0 };
  const opts = { number:1, prefs:{speed:1,volume:1,reciter},verses:file.timestamps,error:vi.fn() };
  const status = {};
  const engine = new Recitation(audio,()=>opts,patch=>Object.assign(status,patch));
  return {engine,audio,status};
}

beforeEach(()=>{
  vi.clearAllMocks();
  vi.spyOn(window.HTMLMediaElement.prototype,"pause").mockImplementation(()=>{});
  qurancom.chapterAudio.mockResolvedValue(file);
});
afterEach(()=>vi.restoreAllMocks());

test("gapless playback crosses a verse boundary without starting another audio file",async()=>{
  const {engine,audio,status} = make();
  engine.start(1);
  await engine.load(1);
  audio.currentTime=.11;
  engine.tick();
  expect(status).toMatchObject({verse:2,word:1});
  expect(audio.play).toHaveBeenCalledTimes(1);
  engine.pause();
  engine.seek(.05);
  expect(status).toMatchObject({playing:false,verse:1});
  engine.toggle();
  expect(audio.currentTime).toBe(.05);
});

test("stop during loading prevents a late response from restarting playback",async()=>{
  const {engine,audio,status} = make();
  const request = engine.load(1);
  engine.stop();
  await request;
  expect(audio.play).not.toHaveBeenCalled();
  expect(status.active).toBe(false);
});

test("a one-verse repeat restarts and stops at the configured count",async()=>{
  const {engine,audio,status} = make();
  engine.start(1,{to:1,times:2});
  await engine.load(1);
  audio.currentTime=.11;
  engine.tick();
  expect(audio.currentTime).toBe(0);
  expect(status.plan.round).toBe(2);
  audio.currentTime=.11;
  engine.tick();
  expect(status.active).toBe(false);
});

test("different reciter catalogs never mix timing or audio for the same numeric ID",async()=>{
  qurancom.verseAudio.mockResolvedValue({url:"verse.mp3",segments:[[0,1,0,100]]});
  const {engine,status} = make(11);
  await engine.load(2);
  engine.tick();
  expect(qurancom.chapterAudio).not.toHaveBeenCalled();
  expect(status).toMatchObject({verse:2,word:1,single:true});
});

test("pause, buffer and seek clear old cues and resume from the media clock",async()=>{
  const {engine,audio,status}=make();
  engine.start(1);
  await engine.load(1);
  engine.tick();
  expect(status.word).toBe(1);
  audio.readyState=2;
  audio.onwaiting();
  engine.tick();
  expect(status.word).toBeNull();
  audio.readyState=4;
  engine.tick();
  expect(status.word).toBe(1);
  engine.pause();
  expect(status.word).toBeNull();
  engine.seek(.12);
  expect(status.word).toBeNull();
  engine.toggle();
  engine.tick();
  expect(status).toMatchObject({verse:2,word:1});
  audio.currentTime=.17;
  engine.tick();
  expect(status.word).toBeNull();
  engine.stop();
});

test.each([true,false])("a sparse chapter cue uses the same reciter's paired verse file and falls back safely with tooltip %s",async playTip=>{
  const {engine,status,audio}=make(5);
  engine.options().prefs.playTip=playTip;
  engine.options().verses=[{verse_key:"1:1",words:[{position:1},{position:2},{position:3}]},file.timestamps[1]];
  qurancom.verseAudio.mockResolvedValue({url:"verse.mp3",segments:[[0,2,0,65],[2,3,70,100]]});
  await engine.load(1);
  engine.tick();
  expect(qurancom.verseAudio).toHaveBeenCalledWith("1:1",5,expect.anything());
  expect(status).toMatchObject({single:true,word:1,through:2});
  expect(audio.src).toContain("verse.mp3");
  audio.onerror();
  engine.tick();
  expect(audio.src).toBe(file.audio_url);
  expect(status.single).toBe(false);
  expect(status.word).toBeNull();
  engine.stop();
});

test("a queued pause from a prior recording cannot interrupt the current one",async()=>{
  const {engine,audio,status}=make();
  await engine.load(1);
  audio.paused=false;
  audio.onpause();
  expect(status.playing).toBe(true);
  audio.paused=true;
  audio.onpause();
  expect(status.playing).toBe(false);
});

test.each([true,false])("continuous playback switches to paired verse audio at a missing cue with tooltip %s",async playTip=>{
  const {engine,audio,status}=make(5);
  engine.options().prefs.playTip=playTip;
  engine.options().verses=[file.timestamps[0],{verse_key:"1:2",words:[{position:1},{position:2}]}];
  qurancom.verseAudio.mockResolvedValue({url:"paired.mp3",segments:[[0,1,0,50],[1,2,50,120]]});
  engine.start(1);
  await vi.waitFor(()=>expect(audio.play).toHaveBeenCalledOnce());
  audio.currentTime=.105;
  engine.tick();
  await vi.waitFor(()=>expect(status.single).toBe(true));
  expect(qurancom.verseAudio).toHaveBeenCalledWith("1:2",5,expect.anything());
  expect(audio.src).toContain("/paired.mp3");
  audio.currentTime=.06;
  engine.tick();
  expect(status).toMatchObject({verse:2,word:2});
  engine.stop();
});

test("a mismatched chapter duration uses the same reciter without replaying old cues",async()=>{
  const {engine,audio,status}=make(3);
  qurancom.chapterAudio.mockResolvedValue({...file,timestamps:[file.timestamps[0],{...file.timestamps[1],timestamp_to:10000}]});
  qurancom.verseAudio.mockResolvedValue({url:"matched.mp3",segments:[[0,1,0,50],[1,2,50,120]]});
  await engine.load(2);
  audio.ondurationchange();
  await vi.waitFor(()=>expect(status.single).toBe(true));
  expect(qurancom.verseAudio).toHaveBeenCalledWith("1:2",3,expect.anything());
  expect(audio.src).toContain("/matched.mp3");
  engine.tick();
  expect(status.word).toBe(1);
  engine.stop();
});

test("a verse file shorter than its timing range still plays without a wrong label",async()=>{
  const {engine,audio,status}=make(8);
  qurancom.verseAudio.mockResolvedValue({url:"short.mp3",segments:[[0,1,0,100],[1,2,100,2500]]});
  await engine.load(1);
  audio.ondurationchange();
  engine.tick();
  expect(status).toMatchObject({playing:true,verse:1,word:null});
  engine.stop();
});

test("narration never substitutes the second author when the first is missing",async()=>{
  const {engine}=make();
  const opts=engine.options();
  opts.prefs={...opts.prefs,speakTranslation:true,translations:[81,20]};
  opts.verses=[{translations:[{resource_id:20,text:"control"}]}];
  opts.editions=[{id:20}];
  const speak=vi.fn(s=>s.onend());
  vi.stubGlobal("speechSynthesis",{speak,cancel:vi.fn()});
  vi.stubGlobal("SpeechSynthesisUtterance",class {});
  try {
    engine.plan={from:1,to:1,each:1,pass:1,times:1,round:1};
    engine.n=1;
    engine.state="playing";
    await engine.advance();
    expect(opts.error).toHaveBeenCalledWith("Translation narration unavailable");
    expect(speak).not.toHaveBeenCalled();
  } finally {vi.unstubAllGlobals();}
});

test("sleep deadline wins over a paused repeat and delayed background timers",async()=>{
  vi.useFakeTimers();
  const {engine,status}=make();
  try{
    engine.start(1,{times:0});
    await engine.load(1);
    engine.setSleep(15);
    engine.pause();
    vi.setSystemTime(Date.now()+16*60000);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(status).toMatchObject({active:false,playing:false,sleep:null});
  } finally {engine.stop();vi.useRealTimers();}
});

test("end of selection stops a repeating range at its last ayah",async()=>{
  const {engine,status}=make();
  engine.start(1,{times:0,to:1});
  await engine.load(1);
  engine.setSleep("end");
  await engine.advance();
  expect(status).toMatchObject({active:false,sleep:null});
});

test("changing or clearing a sleep timer cancels the previous deadline",async()=>{
  vi.useFakeTimers();
  const {engine,status}=make();
  try{
    engine.start(1);
    await engine.load(1);
    engine.setSleep(15);
    engine.setSleep(30);
    vi.advanceTimersByTime(16*60000);
    expect(status.active).toBe(true);
    engine.setSleep(0);
    vi.advanceTimersByTime(31*60000);
    expect(status.active).toBe(true);
  }finally {engine.stop();vi.useRealTimers();}
});
