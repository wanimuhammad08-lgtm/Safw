import { act } from "react";
import { createRoot } from "react-dom/client";
import VoiceClip from "./VoiceClip.jsx";

vi.mock("../../lib/api",()=>({API:"/api"}));
vi.mock("./voiceClip.js",()=>({prepareClip:async file=>file}));
let host,root,grant,stop,send,done;
const button=text=>Array.from(host.querySelectorAll("button")).find(b=>b.textContent===text);
beforeEach(()=>{
  global.IS_REACT_ACT_ENVIRONMENT=true;
  vi.useFakeTimers();
  send=vi.fn();
  stop=vi.fn();
  done=vi.fn();
  vi.stubGlobal("fetch",send);
  vi.stubGlobal("navigator",{mediaDevices:{getUserMedia:()=>new Promise(resolve=>{grant=()=>resolve({getTracks:()=>[{stop}]});})}});
  vi.stubGlobal("MediaRecorder",class {
    start(){this.state="recording";}
    stop(){
      this.state="inactive";
      this.ondataavailable({data:"audio"});
      this.onstop();
    }
  });
  vi.stubGlobal("URL",{createObjectURL:()=>"blob:clip",revokeObjectURL:vi.fn()});
  host=document.createElement("div");
  document.body.appendChild(host);
  root=createRoot(host);
  act(()=>root.render(<VoiceClip token="test-session" lang="ar-SA" done={done}/>));
  act(()=>button("Record").click());
});
afterEach(()=>{
  act(()=>root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(["Cancel","timeout","unmount"])("releases late microphone permission after %s",async action=>{
  if(action==="Cancel") act(()=>button(action).click());
  if(action==="timeout") {
    act(()=>vi.advanceTimersByTime(15000));
    expect(host.textContent).toContain("timed out");
  }
  if(action==="unmount") act(()=>root.render(null));
  await act(async()=>grant());
  expect(stop).toHaveBeenCalledOnce();
  expect(send).not.toHaveBeenCalled();
});

it("stops automatically, keeps a preview and uploads only by explicit request",async()=>{
  await act(async()=>grant());
  await act(async()=>vi.advanceTimersByTime(11000));
  expect(stop).toHaveBeenCalledOnce();
  expect(host.querySelector("audio")).toBeTruthy();
  expect(send).not.toHaveBeenCalled();
  send.mockResolvedValue({ok:true,json:async()=>({text:"البقرة"})});
  await act(async()=>button("Transcribe").click());
  expect(send).toHaveBeenCalledWith("/api/quran/voice-search?language=ar",expect.objectContaining({method:"POST",cache:"no-store"}));
  expect(done).toHaveBeenCalledWith("البقرة");
});

it("can discard the preview and recover from temporary service errors",async()=>{
  await act(async()=>grant());
  await act(async()=>button("Stop recording").click());
  send.mockResolvedValue({ok:false,status:429});
  await act(async()=>button("Transcribe").click());
  expect(host.textContent).toContain("wait a minute");
  act(()=>button("Discard").click());
  expect(host.querySelector("audio")).toBeNull();
  expect(done).not.toHaveBeenCalled();
  expect(URL.revokeObjectURL).toHaveBeenCalledOnce();
});

it("keeps the clip available if a slow request is cancelled",async()=>{
  await act(async()=>grant());
  await act(async()=>button("Stop recording").click());
  send.mockImplementation((_,{signal})=>new Promise((resolve,reject)=>{
    signal.addEventListener("abort",()=>reject(new Error("Cancelled")));
  }));
  act(()=>button("Transcribe").click());
  act(()=>vi.advanceTimersByTime(10000));
  expect(host.textContent).toContain("Still connecting");
  await act(async()=>button("Cancel").click());
  expect(button("Transcribe")).toBeTruthy();
  expect(done).not.toHaveBeenCalled();
});
