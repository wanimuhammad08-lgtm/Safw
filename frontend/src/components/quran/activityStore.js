import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "../../lib/supabase";
import { activityApi } from "./readingSync";
import { readerKey } from "./readingLog";

export function activityStore({name,table,empty,merge,validate,serialize}) {
  const event="safw:"+name;
  const connections=new Map();
  const notify=()=>window.dispatchEvent(new Event(event));
  function read(key) {
    const raw=localStorage.getItem(key);
    return raw ? validate(JSON.parse(raw)) : empty();
  }
  function save(key,value) {
    const raw=JSON.stringify(validate(value));
    if(localStorage.getItem(key)!==raw){
      localStorage.setItem(key,raw);
      notify();
    }
  }

  async function reconcile(api,get,put,active){

    for(let i=0;i<5 && active();i++){
      const row=await api.read();
      if(!active())return;
      const remote=row?validate(row.activity):empty();
      const merged=merge(remote,get());
      if(serialize(remote)!==serialize(merged) && !await api.write(row?.revision,merged))continue;
      if(!active())return;
      const latest=merge(merged,get());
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
    const key=readerKey(name,owner);
    const active=()=>connections.get(owner)===state;
    reconcile(activityApi(supabase,owner,table),()=>read(key),value=>save(key,value),active)
      .then(()=>{state.status="Synced with Safw";})
      .catch(()=>{state.status="Saved on this device · sync unavailable";})
      .finally(()=>{
        state.busy=false;
        if(!active())return;
        notify();
        if(state.retry){state.retry=false;sync(owner);}
      });
  }
  function connect(owner,sessionOnly=false){
    if(!owner || !supabase || !table)return ()=>{};
    const existing=connections.get(owner);
    if(!connections.has(owner)){
      const refresh=()=>{if(!document.hidden) sync(owner);};
      window.addEventListener("online",refresh);
      window.addEventListener("focus",refresh);
      document.addEventListener("visibilitychange",refresh);
      // Keep pending writes alive between routes, but only poll while a view is open.
      const timer=setInterval(()=>{if(connections.get(owner)?.views)refresh();},name==="study"?15000:60000);
      connections.set(owner,{count:0,views:0,stop(){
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
    if(!sessionOnly){
      state.views++;
      if(existing && !state.busy)sync(owner);
    }
    return ()=>{
      if(!sessionOnly)state.views--;
      if(--state.count===0)state.stop();
    };
  }

  function snapshot(key,owner){
    try{return {key,data:read(key),status:connections.get(owner)?.status || "On this device"};}
    catch{return {key,data:empty(),status:"Storage unavailable"};}
  }
  function useActivity(owner,viewId){
    const key=readerKey(name,owner);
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
    },[owner,key,viewId]);
    function update(change){
      try {
        const data=read(key);
        change(data);
        save(key,data);
        sync(owner);
        return true;
      } catch {toast.error("Could not save changes on this device.");return false;}
    }
    return {...(view.key===key?view:snapshot(key,owner)),update,
      syncNow:owner && table && supabase?()=>sync(owner):null};
  }
  return {useActivity,reconcile,connect};
}
