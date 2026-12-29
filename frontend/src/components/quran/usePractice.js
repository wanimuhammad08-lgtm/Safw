import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "../../lib/supabase";
import { activityApi } from "./readingSync";
import { readerKey } from "./readingLog";
import { emptyPractice, mergePractice, serializePractice, validatePractice } from "./practice";

const event="safw:practice";
const connections=new Map();
const notify=()=>window.dispatchEvent(new Event(event));
function read(key) {
  const raw=localStorage.getItem(key);
  return raw ? validatePractice(JSON.parse(raw)) : emptyPractice();
}
function save(key,value) {
  const raw=JSON.stringify(validatePractice(value));
  if(localStorage.getItem(key)!==raw){
    localStorage.setItem(key,raw);
    notify();
  }
}

export async function reconcilePractice(api,get,put,active){
  const serialize=serializePractice;
  for(let i=0;i<5 && active();i++){
    const row=await api.read();
    if(!active())return;
    const remote=row?validatePractice(row.activity):emptyPractice();
    const merged=mergePractice(remote,get());
    if(serialize(remote)!==serialize(merged) && !await api.write(row?.revision,merged))continue;
    if(!active())return;
    const latest=mergePractice(merged,get());
    put(latest);
    if(serialize(latest)===serialize(merged))return;
  }
  if(active())throw Error("Concurrent practice changes");
}
function sync(owner) {
  const state=connections.get(owner);
  if(!state)return;
  if(state.busy){state.retry=true;return;}
  state.busy=true;
  state.status="Syncing…";
  notify();
  const key=readerKey("practice",owner);
  const active=()=>connections.get(owner)===state;
  reconcilePractice(activityApi(supabase,owner,"quran_practice"),()=>read(key),value=>save(key,value),active)
    .then(()=>{state.status="Synced with Safw";})
    .catch(()=>{state.status="Saved on this device · sync unavailable";})
    .finally(()=>{
      state.busy=false;
      if(!active())return;
      notify();
      if(state.retry){state.retry=false;sync(owner);}
    });
}
function connect(owner){
  if(!owner || !supabase)return ()=>{};
  if(!connections.has(owner)){
    const refresh=()=>{if(!document.hidden) sync(owner);};
    window.addEventListener("online",refresh);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    const timer=setInterval(refresh,60000);
    connections.set(owner,{count:0,stop(){
      window.removeEventListener("online",refresh);
      window.removeEventListener("focus",refresh);
      document.removeEventListener("visibilitychange",refresh);
      clearInterval(timer);
      connections.delete(owner);
    }});
    refresh();
  }
  const state=connections.get(owner);
  state.count++;
  return ()=>{if(--state.count===0)state.stop();};
}

function snapshot(key,owner){
  try{return {key,data:read(key),status:connections.get(owner)?.status || "On this device"};}
  catch{return {key,data:emptyPractice(),status:"Practice storage unavailable"};}
}
export function usePractice(owner){
  const key=readerKey("practice",owner);
  const [view,set]=useState(()=>snapshot(key,owner));
  useEffect(()=>{
    function refresh(){set(snapshot(key,owner));}
    const storage=e=>{if(e.key===key || e.key===null)refresh();};
    window.addEventListener(event,refresh);
    window.addEventListener("storage",storage);
    const disconnect=connect(owner);
    refresh();
    return ()=>{
      window.removeEventListener(event,refresh);
      window.removeEventListener("storage",storage);
      disconnect();
    };
  },[owner,key]);
  function update(change){
    try {
      const data=read(key);
      change(data);
      save(key,data);
      sync(owner);
      return true;
    } catch {toast.error("Could not save practice on this device.");return false;}
  }
  return {...(view.key===key?view:snapshot(key,owner)),update};
}
