import { supabase } from "../../lib/supabase";
import { addTime, dayKey, excludeDeviceTime, mergeLogs, readerKey, readLog, validateLog, versionLog } from "./readingLog";

const states=new Map();
export const activityEvent="safw:activity";
const notify=owner=>window.dispatchEvent(new CustomEvent(activityEvent,{detail:owner}));
export const syncState=owner=>states.get(owner)?.status || "idle";

function deviceId(owner) {
  const key=readerKey("device",owner);
  if(!localStorage.getItem(key)) localStorage.setItem(key,crypto.randomUUID());
  return localStorage.getItem(key);
}

export function needsConsent(owner,log) {
  return !!owner && log.v!==1 && !!(log.days.length || log.goal);
}

function store(owner,log) {
  const key=readerKey("activity",owner);
  const serialized=JSON.stringify(log);
  if(localStorage.getItem(key)!==serialized) {
    localStorage.setItem(key,serialized);
    notify(owner);
  }
}

export function importActivity(owner) {
  if (!owner) return;
  store(owner,versionLog(readLog(owner),deviceId(owner)));
  syncNow(owner);
}

export function updateActivity(owner,action) {
  const cached=readLog(owner);
  const local=!owner || needsConsent(owner,cached);
  const device=local?"local":deviceId(owner);
  const log=local?cached:versionLog(cached,device);
  const now=new Date();
  let next;
  if(action.exclude && !local) {
    next=excludeDeviceTime(log,action.exclude,device,action.amount);
  } else if(action.clear) {
    next={...log,days:[],clearedAt:Math.max(now.getTime(),(log.clearedAt || 0)+1)};
  } else if(action.goal!==undefined) {
    const goal=action.goal;
    const at=Math.max(now.getTime(),(log.goalAt || 0)+1);
    next={...log,goal,goalAt:at,days:log.days.map(day=>
      goal && day.key===dayKey(now)?{...day,goal,goalAt:at}:day)};
  } else {
    if(!log.goal) return;
    next=addTime(log,now,action.seconds,action.place,device);
  }
  store(owner,next);
  if(!local) syncNow(owner);
}

export function activityApi(client,owner,tableName="reading_activity") {
  return {
    async read() {
      const {data,error}=await client.from(tableName).select("revision,activity")
        .eq("user_id",owner).maybeSingle();
      if(error) throw error;
      return data;
    },
    async write(previous,activity) {
      const revision=crypto.randomUUID();
      const table=client.from(tableName);
      const request=previous?table.update({activity,revision}).eq("user_id",owner).eq("revision",previous)
        :table.insert({user_id:owner,activity,revision});
      const {data,error}=await request.select("revision").maybeSingle();
      if(error?.code==="23505") return false;
      if(error) throw error;
      return data?.revision===revision;
    }
  };
}

// Compare-and-swap prevents a stale tab from overwriting another device.
// Re-read the device cache after every network call so local edits survive.
export async function reconcile(api,read,write,active) {
  for(let attempt=0;attempt<5 && active();attempt++) {
    const remote=await api.read();
    if(!active()) return;
    const local=validateLog(read());
    const cloud=remote?validateLog(remote.activity):local;
    const merged=mergeLogs(cloud,local);
    const changed=remote?JSON.stringify(mergeLogs(cloud,cloud))!==JSON.stringify(merged)
      :!!(local.goalAt || local.days.length || local.goal || local.clearedAt);
    if(changed && !await api.write(remote?.revision,merged)) continue;
    if(!active()) return;
    const newest=mergeLogs(merged,validateLog(read()));
    write(newest);
    if(JSON.stringify(newest)===JSON.stringify(merged)) return;
  }
  if(active()) throw Error("Concurrent updates");
}

export function syncNow(owner) {
  const state=states.get(owner);
  if(!state || !owner || needsConsent(owner,readLog(owner))) return;
  if(state.pending) {state.retry=true;return;}
  state.pending=true;
  state.status="syncing";
  notify(owner);
  const active=()=>states.get(owner)===state;
  reconcile(activityApi(supabase,owner),()=>versionLog(readLog(owner),deviceId(owner)),
    log=>store(owner,log),active)
    .then(()=>{state.status="saved";})
    .catch(()=>{state.status="offline";})
    .finally(()=>{
      state.pending=false;
      if(!active()) return;
      notify(owner);
      if(state.retry) {state.retry=false;syncNow(owner);}
    });
}

export function connectActivity(owner) {
  if(!owner || !supabase) return;
  states.set(owner,{status:"idle"});
  const refresh=()=>{if(!document.hidden) syncNow(owner);};
  const onStorage=e=>{if(e.key===readerKey("activity",owner)) notify(owner);};
  window.addEventListener("online",refresh);
  window.addEventListener("focus",refresh);
  window.addEventListener("storage",onStorage);
  document.addEventListener("visibilitychange",refresh);
  const timer=setInterval(refresh,60000);
  refresh();
  return ()=>{
    states.delete(owner);
    clearInterval(timer);
    window.removeEventListener("online",refresh);
    window.removeEventListener("focus",refresh);
    window.removeEventListener("storage",onStorage);
    document.removeEventListener("visibilitychange",refresh);
  };
}
