// Guest data never becomes the next account’s history.
export function readerKey(name,owner) {
  return "safw:reader:"+name+":"+(owner || "guest");
}

export function dayKey(date, offset=0) {
  const day = new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset,12);
  return [day.getFullYear(),String(day.getMonth()+1).padStart(2,"0"),String(day.getDate()).padStart(2,"0")].join("-");
}

export function readLog(owner) {
  try {
    const data = JSON.parse(localStorage.getItem(readerKey("activity",owner)));
    if (Number.isInteger(data?.goal) && data.goal>=0 && data.goal<=120 && Array.isArray(data.days)) return data;
  } catch { /* Storage may be disabled. */ }
  return {goal:0,days:[]};
}

export function addTime(log, date, seconds, place, device="local") {
  const key=dayKey(date);
  const previous=log.days.find(d=>d.key===key);
  const parts={...previous?.parts};
  parts[device]=(previous?.parts ? parts[device] || 0 : previous?.seconds || 0)+seconds;
  const today={key,seconds:totalTime(parts,previous?.excluded),...(previous?.excluded?{excluded:previous.excluded}:{}),place,goal:log.goal,goalAt:log.goalAt || 0,parts,at:date.getTime()};
  return {...log, days:[today,...log.days.filter(d=>d.key!==key)].slice(0,366)};
}

export function streak(days,now) {
  const complete=new Set(days.filter(d=>d.goal>0 && d.seconds>=d.goal*60).map(d=>d.key));
  const start=complete.has(dayKey(now))?0:1;
  let count=0;
  while(complete.has(dayKey(now,-(start+count)))) count++;
  return count;
}

function totalTime(parts,excluded={}) {
  return Object.entries(parts).reduce((sum,[device,n])=>sum+Math.max(0,n-(excluded[device] || 0)),0);
}

// Subtract only the confirmed cumulative count. An offline copy can never
// add that time back, while later reading on the same browser still counts.
export function excludeDeviceTime(log,key,device,amount) {
  const day=log.days.find(d=>d.key===key);
  if(!day || !Number.isFinite(amount) || amount<=0 || amount>day.parts?.[device]) return log;
  const excluded={...day.excluded,[device]:Math.max(amount,day.excluded?.[device] || 0)};
  return {...log,days:log.days.map(d=>d===day?{...day,excluded,seconds:totalTime(day.parts,excluded)}:d)};
}

export function versionLog(log,device) {
  if (log.v===1) return log;
  return {v:1,goal:log.goal,goalAt:0,clearedAt:0,days:log.days.map(day=>({
    ...day,at:day.at || new Date(day.key+"T00:00:00").getTime(),parts:{[device]:day.seconds}
  }))};
}

export function validateLog(log) {
  const validTime=n=>Number.isSafeInteger(n) && n>=0;
  const validGoal=n=>Number.isInteger(n) && n>=0 && n<=120;
  const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d?.key) && validGoal(d.goal) && validTime(d.at) && validTime(d.goalAt ?? 0) &&
    Number.isInteger(d.place?.surah) && d.place.surah>=1 && d.place.surah<=114 &&
    Number.isInteger(d.place?.n) && d.place.n>=1 && d.place.n<=286 &&
    (!d.excluded || Object.entries(d.excluded).every(([id,n])=>Number.isFinite(n) && n>=0 && n<=d.parts?.[id])) &&
    d.parts && Object.entries(d.parts).every(([id,n])=>/^[0-9a-f-]{36}$/.test(id) && Number.isFinite(n) && n>=0);
  if(log?.v!==1 || !validGoal(log.goal) || !validTime(log.goalAt) || !validTime(log.clearedAt) ||
     !Array.isArray(log.days) || log.days.length>366 || !log.days.every(validDay)) throw Error("Invalid activity");
  return log;
}

// Each device advances only its own counter. Taking maxima makes replay after
// an interrupted save idempotent. A clear starts a new generation on all devices.
export function mergeLogs(a,b) {
  const clearedAt=Math.max(a.clearedAt,b.clearedAt);
  const latest=a.goalAt>b.goalAt || (a.goalAt===b.goalAt && a.goal>b.goal)?a:b;
  const dates=new Map();
  for(const log of [a,b]) {
    if(log.clearedAt!==clearedAt) continue;
    for(const day of log.days) {
      const old=dates.get(day.key);
      const parts={...old?.parts};
      for(const [id,n] of Object.entries(day.parts)) parts[id]=Math.max(parts[id] || 0,n);
      const excluded={...old?.excluded};
      for(const [id,n] of Object.entries(day.excluded || {})) excluded[id]=Math.max(excluded[id] || 0,n);
      const offsets=Object.fromEntries(Object.entries(excluded).sort(([a],[b])=>a.localeCompare(b)));
      const last=old && (old.at>day.at || (old.at===day.at &&
        old.place.surah*1000+old.place.n>day.place.surah*1000+day.place.n))?old:day;
      const target=old && ((old.goalAt || 0)>(day.goalAt || 0) ||
        ((old.goalAt || 0)===(day.goalAt || 0) && old.goal>day.goal))?old:day;
      const counters=Object.fromEntries(Object.entries(parts).sort(([a],[b])=>a.localeCompare(b)));
      dates.set(day.key,{key:day.key,at:last.at,place:{surah:last.place.surah,n:last.place.n},
        goal:target.goal,goalAt:target.goalAt || 0,parts:counters,seconds:totalTime(counters,offsets),
        ...(Object.keys(offsets).length?{excluded:offsets}:{})});
    }
  }
  return {v:1,goal:latest.goal,goalAt:latest.goalAt,clearedAt,
    days:[...dates.values()].sort((a,b)=>b.key.localeCompare(a.key)).slice(0,366)};
}

export function latestReading(owner) {
  try {
    const last=JSON.parse(localStorage.getItem(readerKey("last",owner)) || "null");
    const log=readLog(owner);
    const day=log.days[0];
    if(!owner || log.v!==1) return last;
    if(!day || day.at<=(last?.timestamp || 0)) return last?.timestamp<=log.clearedAt?null:last;
    const {surah,n}=day.place;
    return {number:surah,ayah:n,englishName:"Surah "+surah,timestamp:day.at};
  } catch { return null; }
}
