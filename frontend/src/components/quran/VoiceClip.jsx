import { useEffect, useRef, useState } from "react";
import { API } from "../../lib/api";
import { prepareClip } from "./voiceClip.js";

function RecordingStatus({phrase}){
  const [elapsed,set]=useState(0);
  useEffect(()=>{
    const start=Date.now();
    const clock=setInterval(()=>set(Math.min(11,Math.floor((Date.now()-start)/1000))),1000);
    return ()=>clearInterval(clock);
  },[]);
  return <p className="mt-2 text-xs font-semibold" role="status">Listening… {phrase?"Say the phrase you remember, then stop.":"Say “chapter two, verse five” or a search phrase, then stop."}
    <span aria-hidden="true"> {elapsed} / 11 s</span></p>;
}

export default function VoiceClip({token,lang,done,phrase=false,includePreview=false,autoRecord=false}) {
  const [phase,setPhase]=useState("ready");
  const [error,warn]=useState("");
  const [audio,preview]=useState(null);
  const [devices,setDevices]=useState([]);
  const [source,setSource]=useState("");
  const task=useRef(null);
  useEffect(()=>{
    let live=true;
    async function inputs() {
      try {
        const all=await navigator.mediaDevices?.enumerateDevices?.();
        if(live && all) setDevices(all.filter(item=>item.kind==="audioinput" && item.deviceId && item.deviceId!=="communications"));
      } catch { /* The browser can still select its default input. */ }
    }
    inputs();
    navigator.mediaDevices?.addEventListener?.("devicechange",inputs);
    return ()=>{live=false;navigator.mediaDevices?.removeEventListener?.("devicechange",inputs);};
  },[phase]);
  const input=useRef(null);

  useEffect(()=>()=>{task.current?.cancel();task.current=null;},[]);
  useEffect(()=>{
    if(audio) return ()=>URL.revokeObjectURL(audio.url);
  },[audio]);

  async function prepare(file) {
    if(!file) return;
    const operation={cancel:()=>{}};
    task.current=operation;
    warn("");
    setPhase("preparing");
    try {
      const blob=await prepareClip(file);
      if(task.current===operation) preview({blob,url:URL.createObjectURL(blob)});
    } catch(e) {
      if(task.current===operation) warn(e.name==="Error"?e.message:"Could not read this recording. Try a short WAV clip.");
    } finally {
      if(task.current===operation) {task.current=null;setPhase("ready");}
    }
  }

  function cancelRecording(reason="") {
    task.current?.cancel();
    task.current=null;
    setPhase("ready");
    warn(reason);
  }

  async function record() {
    if(task.current) return;
    let stream,recorder,timer;
    function release(){
      clearTimeout(timer);
      stream?.getTracks().forEach(track=>track.stop());
      stream=null;
    }
    const operation={cancel:release,stop:()=>{
      if(recorder?.state==="recording") recorder.stop();
      release();
    }};
    task.current=operation;
    warn("");
    setPhase("requesting");
    timer=setTimeout(()=>cancelRecording("Microphone permission timed out. Check your browser or choose a clip."),15000);
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,...(source?{deviceId:{exact:source}}:{})}});
      clearTimeout(timer);
      if(task.current!==operation) {release();return;}
      recorder=new MediaRecorder(stream);
      const pieces=[];
      recorder.ondataavailable=e=>pieces.push(e.data);
      recorder.onstop=()=>{
        release();
        if(task.current===operation) prepare(new Blob(pieces,{type:recorder.mimeType}));
      };
      recorder.onerror=()=>{
        release();
        if(task.current===operation) {task.current=null;setPhase("ready");warn("Recording interrupted.");}
      };
      recorder.start();
      setPhase("recording");
      timer=setTimeout(operation.stop,11000);
    } catch {
      release();
      if(task.current===operation) {task.current=null;setPhase("ready");warn("Microphone unavailable. Check browser permissions.");}
    }
  }

  // Only the practice reader opts in after an explicit press-and-hold.
  useEffect(()=>{
    if(!autoRecord)return;
    const start=setTimeout(()=>{if(!document.hidden && !task.current)record();},0);
    return ()=>clearTimeout(start);
    // Each press mounts a fresh recorder. Never restart when the user stops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[autoRecord]);

  async function send() {
    if(task.current || !audio) return;
    const controller=new AbortController();
    const operation={cancel:()=>controller.abort()};
    task.current=operation;
    setPhase("sending");
    warn("");
    const slow=setTimeout(()=>{
      if(task.current===operation) setPhase("waiting");
    },10000);
    const timer=setTimeout(operation.cancel,75000);
    try {
      const response=await fetch(API+"/quran/voice-search?language="+lang.slice(0,2),{
        method:"POST",headers:{"Content-Type":"audio/wav",Authorization:"Bearer "+token},
        body:audio.blob,signal:controller.signal,redirect:"error",cache:"no-store"
      });
      if(!response.ok) {
        if(task.current===operation) warn(({401:"Sign in again to transcribe.",422:"No clear speech detected. Record again.",
          429:"Please wait a minute and try again."})[response.status] || "Transcription unavailable. Try typing instead.");
        return;
      }
      const result=await response.json();
      if(!result.text?.trim()) throw Error();
      if(task.current===operation && (includePreview?done(result.text,audio.blob):done(result.text))===false) warn("No clear speech detected. Record again.");
    } catch {
      if(task.current===operation) warn("Could not connect. Try again or type your search.");
    } finally {
      clearTimeout(slow);
      clearTimeout(timer);
      if(task.current===operation) {task.current=null;setPhase("ready");}
    }
  }

  useEffect(()=>{
    function hide(){
      if(document.hidden && task.current?.stop) {
        cancelRecording("Recording cancelled when you left the page.");
      }
    }
    document.addEventListener("visibilitychange",hide);
    return ()=>document.removeEventListener("visibilitychange",hide);
  },[]);

  const action="rounded-full bg-primary text-primary-foreground px-3 py-2";
  return <div className="mt-2 border-t border-border pt-2 text-sm">
    <p className="text-xs leading-relaxed">Up to 12 seconds. Only “Transcribe” sends the clip to Safw and Groq for speech recognition. Safw doesn’t save audio.</p>
    {phase==="ready" && !audio && devices.some(d=>d.deviceId!=="default") &&
      <select aria-label="Microphone" className="w-full my-2 bg-transparent border border-border p-2 rounded-lg" value={source}
        onChange={e=>setSource(e.target.value)}>
        <option value="">Default microphone</option>
        {devices.filter(d=>d.deviceId!=="default").map((d,i)=><option value={d.deviceId} key={d.deviceId}>{d.label || "Microphone "+(i+1)}</option>)}
      </select>}
    {phase==="recording" && <RecordingStatus phrase={phrase}/>}
    {audio && <audio aria-label="Preview recording" className="w-full my-2 h-10" controls src={audio.url}/>}
    <div className="flex flex-wrap items-center gap-3 mt-2">
      {phase==="ready" && (audio?<><button type="button" className={action} onClick={send}>Transcribe</button>
        <button type="button" onClick={()=>{preview(null);warn("");}}>Discard</button></>:<>
        {window.MediaRecorder && navigator.mediaDevices?.getUserMedia &&
          <button type="button" className={action} onClick={record}>Record</button>}
        <input type="file" ref={input} hidden accept="audio/*" onChange={e=>{prepare(e.target.files[0]);e.target.value="";}}/>
        <button type="button" className="underline py-2" onClick={()=>input.current.click()}>Choose clip</button>
      </>)}
      {phase==="recording" && <button type="button" className={action} onClick={()=>task.current?.stop()}>Stop recording</button>}
      {(phase==="requesting" || phase==="recording") &&
        <button className="underline py-2" type="button" onClick={()=>cancelRecording()}>Cancel</button>}
      {(phase==="sending" || phase==="waiting") &&
        <button type="button" className="underline py-2" onClick={()=>{task.current?.cancel();task.current=null;setPhase("ready");}}>Cancel</button>}
      <span role="status">{error || ({sending:"Transcribing…",waiting:"Still connecting. Safw can take a minute to wake up.",preparing:"Preparing…",requesting:"Waiting for microphone…"})[phase]}</span>
    </div>
  </div>;
}
