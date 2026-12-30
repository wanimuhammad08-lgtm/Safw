import {serializePractice} from "./practice";

// From the same Quran Foundation chapter catalogue as services.verse_notes.
export const counts=[
    7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110,
    98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88,
    75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24,
    13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
    29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3,
    9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];
export function validKey(key){
  if(typeof key!=="string" || !/^[1-9]\d{0,2}:[1-9]\d{0,2}$/.test(key))return false;
  const [s,n]=key.split(":").map(Number);
  return n<=counts[s-1];
}
export function adjacent(key,step){
  if(!validKey(key) || ![-1,1].includes(step))return null;
  const [s,n]=key.split(":").map(Number);
  if(n+step===0)return s===1?null:(s-1)+":"+counts[s-2];
  if(n+step>counts[s-1])return s===114?null:(s+1)+":1";
  return s+":"+(n+step);
}

export const emptyStudy=()=>({v:1,words:{},notes:{},desks:{},journey:{}});
export function journeyKey(topic,page,group,start,end){
  return [topic,page,group,start,end].join("/");
}
export function journeyItem(id){
  const [topic,page,group,start,end]=id.split("/");
  if(!/^[1-9]\d{0,4}$/.test(topic) || !/^[1-9]\d{0,2}$/.test(page) || +page>200 ||
    !/^[1-9]\d{0,11}$/.test(group) || !validKey(start) || !validKey(end) ||
    start.localeCompare(end,"en",{numeric:true})>0 || journeyKey(topic,page,group,start,end)!==id)return null;
  return {topic:+topic,page:+page,group:+group,start,end};
}
export function currentSource(data,step){
  if(!step || data?.source!=="quran-foundation" || !data.authority?.trim())return null;
  return data.items.find(row=>row.id===step.group && row.title?.trim() &&
    row.spans.some(([a,b])=>a===step.start && b===step.end))||null;
}
export function journeySteps(data){
  return Object.entries(data.journey||{}).filter(([,x])=>!x.deleted)
    .sort(([a,x],[b,y])=>x.added-y.added || a.localeCompare(b));
}
export function withinStep(step,key){
  return !!step && validKey(key) && key.localeCompare(step.start,"en",{numeric:true})>=0 &&
    key.localeCompare(step.end,"en",{numeric:true})<=0;
}
const time=t=>Number.isSafeInteger(t) && t>=0 && t<8640000000000000;
export const sourceId=id=>typeof id==="string" && /^(tr|tf)-[1-9]\d{0,4}$/.test(id);
export function validateStudy(data){
  function check(ok){if(!ok)throw Error("Invalid study record");}
  check(data?.v===1);
  if(data.journey===undefined)data.journey={};
  check(data.journey && typeof data.journey==="object" && !Array.isArray(data.journey));
  for(const [id,row] of Object.entries(data.journey)){
    const step=journeyItem(id);
    check(step && time(row?.at) && (row.deleted===true ||
      (time(row.added) && ["pending","done","skipped"].includes(row.state) &&
       (row.cursor===undefined || withinStep(step,row.cursor)))));
  }
  for(const field of ["words","notes","desks"]){
    const items=data[field];
    check(items && typeof items==="object" && !Array.isArray(items));
    for(const [id,x] of Object.entries(items)){
      check(time(x?.at));
      if(field==="desks"){
        check(id==="recent" && validKey(x.key) && sourceId(x.left) && sourceId(x.right));
        if(x.linked===false)check(validKey(x.a) && validKey(x.b) && [0,1].includes(x.focus));
        continue;
      }
      const [s,n,detail]=id.split(":");
      check(validKey(s+":"+n) && id===s+":"+n+":"+detail);
      if(field==="notes")check(sourceId(detail) && (x.deleted===true ||
        (typeof x.body==="string" && x.body.trim() && x.body.length<=2000)));
      else{
        check(/^[1-9]\d{0,2}$/.test(detail) && +detail<=300);
        if(x.deleted)continue;
        check(Number.isSafeInteger(x.id) && x.id>0 && x.edition===59 && /^[0-9a-f]{64}$/.test(x.digest));
        check(typeof x.exact==="boolean" && Number.isInteger(x.page) && x.page>0 && x.page<=4000);
        check(time(x.due) && Number.isInteger(x.step) && x.step>=0 && x.step<=4);
      }
    }
  }
  check(new TextEncoder().encode(JSON.stringify(data)).length<1500000);
  return data;
}
export function mergeStudy(first,second){
  const result=emptyStudy();
  for(const field of ["words","desks","notes","journey"]){
    for(const data of [first,second])for(const [id,item] of Object.entries(data[field]||{})){
      const prior=result[field][id];
      if(!prior || item.at>prior.at || (item.at===prior.at &&
        (item.deleted && !prior.deleted || !!item.deleted===!!prior.deleted && serializePractice(item)>serializePractice(prior))))result[field][id]=item;
    }
  }
  return result;
}

export function putStudy(data,field,id,previous,value){
  if(data[field][id]?.at!==previous?.at)throw Error("Newer edit available");
  data[field][id]={...value,at:Math.max(Date.now(),(previous?.at||0)+1)};
}

export async function wordDigest(row){
  if(!row?.meaning?.trim() || !row.form || !row.verse || !validKey(row.key))throw Error("No matching word");
  const bytes=new TextEncoder().encode(JSON.stringify([59,row.id,row.key,row.position,row.form,row.meaning,row.verse]));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
}

export async function checkedWord(data,location,record){
  if(data?.source!=="quran-foundation" || data.edition!==59)throw Error("Wrong resource");
  const rows=data.items.filter(r=>r.id===record.id && r.key+":"+r.position===location);
  if(rows.length!==1 || await wordDigest(rows[0])!==record.digest)throw Error("Word changed");
  return rows[0];
}

export function approvedEdges(result,key){
  if(result?.source!=="quran-foundation" || result.verse!==key || result.kind!=="related")throw Error("Wrong verse");
  const seen=new Set([key]);
  return result.items.filter(row=>{
    if(!validKey(row.id) || !validKey(row.end) || seen.has(row.id) || !row.arabic?.trim() ||
       row.end.localeCompare(row.id,"en",{numeric:true})<0 || !row.relation?.trim())return false;
    seen.add(row.id);
    return true;
  });
}
