import { dayKey } from "./readingLog";

export const colors={mint:"Mint",sky:"Sky",lilac:"Lilac",rose:"Rose"};
export const emptyPractice=()=>({v:1,marks:{},reviews:{},checks:{}});
export const entries=map=>Object.entries(map).filter(([,record])=>!record.deleted);
export const datesAfter=(key,n)=>dayKey(new Date(key+"T12:00:00"),n);
export const rangeLabel=({s,from,to})=>s+":"+from+(to>from?"–"+to:"");

export function schedule(plan,checks) {
  if(!plan || !Number.isInteger(plan.first) || plan.first<1 || plan.first>604) return [];
  const days=[];
  for(let i=0;i<731;i++){
    const date=datesAfter(plan.start,i);
    if(date>plan.end) break;
    if(!plan.rest.includes(new Date(date+"T12:00:00").getDay())) days.push(date);
  }
  // Only skip pages confirmed before the user accepted this schedule.
  if(!days.length)return [];
  const pages=[];
  for(let p=plan.first;p<=604;p++) if(!plan.skipped.includes(p)) pages.push(p);
  const n=Math.floor(pages.length/days.length),rem=pages.length%days.length;
  return days.map((date,i)=>{
    const chunk=pages.splice(0,n+(i<rem?1:0));
    return {date,pages:chunk,remaining:chunk.filter(p=>!checks[p]?.done)};
  }).filter(d=>d.pages.length);
}

export function intervals(pages) {
  const result=[];
  for(const p of pages){
    const prev=result.at(-1);
    if(prev && prev.end===p-1) prev.end=p;
    else result.push({start:p,end:p});
  }
  return result.map(({start,end})=>start===end?String(start):start+"–"+end).join(", ");
}

export function review(previous,rating,now=new Date()) {
  const steps=[2,4,7,14,30];
  const index=previous?.step || 0;
  const delay=rating==="Good"?steps[index]:1;
  const due=rating==="Again" ? now.getTime()+600000 :
    new Date(dayKey(now,delay)+"T00:00:00").getTime();
  return {due,rating,step:rating==="Good"?Math.min(index+1,4):0,at:now.getTime(),rule:1};
}

// Each verse or page has its own version. Retain tombstones so a stale
// browser cannot resurrect a removed highlight or an undone review.
export function serializePractice(value) {
  // JSONB can return fields in a different order than the client.
  return JSON.stringify(value,(_,object)=>object && typeof object==="object" && !Array.isArray(object)
    ? Object.fromEntries(Object.keys(object).sort().map(key=>[key,object[key]])) : object);
}
function latest(a,b) {
  if(!a || !b) return a || b;
  return a.at===b.at ? (serializePractice(a)>serializePractice(b)?a:b) : a.at>b.at?a:b;
}
export function mergePractice(a,b){
  const merged=emptyPractice();
  for(const field of ["plan","session"]){
    const value=latest(a[field],b[field]);
    if(value) merged[field]=value;
  }
  for(const field of ["reviews","checks","marks"]){
    for(const key of [...new Set([...Object.keys(a[field]),...Object.keys(b[field])])].sort()){
      merged[field][key]=latest(a[field][key],b[field][key]);
    }
  }
  return merged;
}
export function validatePractice(data) {
  const positive=(n,max)=>Number.isInteger(n) && n>=1 && n<=max;
  const date=s=>typeof s==="string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && datesAfter(s,0)===s;
  const time=n=>Number.isSafeInteger(n) && n>=0 && n<8640000000000000;
  const valid=(condition)=>{if(!condition) throw Error("Invalid practice data");};
  valid(data?.v===1);
  for(const field of ["marks","reviews","checks"]){
    const map=data[field];
    valid(map && typeof map==="object" && !Array.isArray(map));
    for(const [key,item] of Object.entries(map)){
      valid(time(item?.at));
      if(field==="checks") { valid(positive(+key,604) && typeof item.done==="boolean");continue; }
      const [s,n]=key.split(":").map(Number);
      valid(key===s+":"+n && positive(s,114) && positive(n,286));
      if(item.deleted===true){valid(!item.color);continue;}
      if(field==="marks")valid(Object.hasOwn(colors,item.color) && typeof item.collection==="string" && item.collection.length<=60);
      else valid(time(item.due) && ["Again","Hard","Good","Manual"].includes(item.rating) && positive(item.step+1,5));
    }
  }
  const p=data.plan;
  if(p) valid(time(p.at) && date(p.start) && date(p.end) && p.end>=p.start && p.end<=datesAfter(p.start,730) &&
    positive(p.first,604) && Array.isArray(p.rest) && Array.isArray(p.skipped) && p.skipped.every(n=>positive(n,604)));
  const r=data.session;
  if(r) valid(time(r.at) && positive(r.s,114) && positive(r.from,286) && positive(r.to,286) &&
    positive(r.n,286) && r.from<=r.n && r.n<=r.to && positive(r.each,10) && positive(r.reciter,10000));
  return data;
}
