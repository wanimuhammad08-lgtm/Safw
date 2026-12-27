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
