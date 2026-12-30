import {act} from "react";
import {createRoot} from "react-dom/client";
import {MemoryRouter} from "react-router-dom";
import {Desk} from "./StudyDesk";
import {emptyStudy,mergeStudy,validateStudy} from "./studyData";
import {activityStore} from "./activityStore";
import {serializePractice} from "./practice";

const reads=vi.hoisted(()=>vi.fn(async()=>null));
vi.mock("../../lib/supabase",()=>({supabase:{}}));
vi.mock("./readingSync",()=>({activityApi:()=>({read:reads})}));

vi.mock("../../lib/api",()=>({quran:{
  readerEditions:async()=>[{id:20,name:"Translation",language_name:"English"}],
  readerTafsirs:async()=>[{id:169,name:"Commentary",language_name:"English"}]
}}));
vi.mock("../../lib/qurancom",()=>({qurancom:{
  chapters:async()=>[],verse:async()=>({translations:[]}),tafsir:async()=>{throw Error();}
}}));
vi.mock("./library",()=>({useResource:()=>({})}));
vi.mock("./Words",()=>({Translation:()=>null}));

let host,root;
beforeEach(()=>{
  global.IS_REACT_ACT_ENVIRONMENT=true;
  host=document.createElement("div");
  document.body.appendChild(host);
  root=createRoot(host);
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.useRealTimers();});

const desk={key:"2:35",linked:false,focus:1,a:"1:1",b:"2:35",left:"tf-169",right:"tr-20",at:100};
async function render(saved,route=""){
  const data=emptyStudy();
  if(saved)data.desks.recent=saved;
  await act(async()=>root.render(<MemoryRouter>
    <Desk params={new URLSearchParams(route)} study={{data}}/>
  </MemoryRouter>));
}
const values=()=>Array.from(host.querySelectorAll("select"),s=>s.value);

it("restores a delayed cross-device desk exactly once, including focus and editions",async()=>{
  await render();
  await render(desk);
  expect(values()).toEqual(["2","35","tf-169","tr-20"]);
  expect(host.textContent).toContain("Link verses");
  await render({...desk,key:"2:36",b:"2:36",at:101});
  expect(values()[1]).toBe("35");
});
it("does not move a reader who has already interacted while sync was pending",async()=>{
  await render();
  const input=host.querySelector("select");
  act(()=>{input.focus();input.value="3";input.dispatchEvent(new Event("change",{bubbles:true}));});
  await render(desk);
  expect(values().slice(0,2)).toEqual(["3","1"]);
});
it("preserves explicit deep links when opening the same account elsewhere",async()=>{
  await render(null,"ref=7:19");
  await render(desk,"ref=7:19");
  expect(values().slice(0,2)).toEqual(["7","19"]);
});

it("refreshes on entry and only polls active study views",async()=>{
  const {connect:connectStudy}=activityStore({name:"study",table:"quran_study",empty:emptyStudy,
    merge:mergeStudy,validate:validateStudy,serialize:serializePractice});
  vi.useFakeTimers();
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
  reads.mockClear();
  const session=connectStudy("study-client",true);
  await vi.advanceTimersByTimeAsync(30000);
  expect(reads).toHaveBeenCalledTimes(1);
  const close=connectStudy("study-client");
  expect(reads).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(15000);
  expect(reads).toHaveBeenCalledTimes(3);
  close();
  await vi.advanceTimersByTimeAsync(30000);
  expect(reads).toHaveBeenCalledTimes(3);
  session();
  vi.restoreAllMocks();
});
