import {list,verified,replaceCurrent} from "./store.js";
const byId=id=>document.getElementById(id);
let size=32,version=0;
function resize(step){
  size=Math.max(24,Math.min(size+step,52));
  document.documentElement.style.setProperty("--size",size+"px");
  byId("less").disabled=size===24;
  byId("more").disabled=size===52;
}
byId("less").onclick=()=>resize(-2);
byId("more").onclick=()=>resize(2);
const select=byId("library"),status=byId("status"),area=byId("verses");
let pending;
async function checkEdition(row,current){
  if(navigator.onLine===false || !row.origin)return;
  const origin=new URL(row.origin);
  const local=host=>["localhost","127.0.0.1"].includes(host);
  if(origin.origin!==location.origin && origin.origin!=="https://safw-backend.onrender.com" &&
      !(local(location.hostname) && local(origin.hostname)))return;
  pending=new AbortController();
  const options={signal:pending.signal,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"};
  const path=origin.origin+"/api/quran/library/packs";
  const suffix="?english="+row.english;
  const res=await fetch(path+suffix,options);
  if(current!==version)return;
  if(res.status===410){
    row.withdrawn=true;
    await replaceCurrent(row,null);
    if(current===version){
      area.replaceChildren();
      status.textContent="The provider withdrew this edition. Open Safw to check other downloads.";
    }
    return;
  }
  if(!res.ok)throw Error();
  const catalog=await res.json();
  const entry=catalog.chapters?.find(x=>x.s===row.s);
  if(!entry || catalog.source!=="quran-foundation")throw Error();
  if(entry.sha256===row.sha256)return;
  const update=await fetch(path+"/"+row.s+suffix,options);
  if(!update.ok)throw Error();
  const next={...row,...entry,bytesData:await update.arrayBuffer(),verifiedAt:Date.now()};
  if(current!==version)return;
  const previous=await replaceCurrent(row,next);
  if(current!==version || previous?.sha256!==row.sha256)return;
  Object.assign(row,next);
  await read(row,false);
}
function element(tag,value){
  const el=document.createElement(tag);
  el.textContent=value;
  return el;
}
async function read(row,refresh=true){
  pending?.abort();
  const current=++version;
  area.replaceChildren();
  if(row.withdrawn){
    status.textContent="This edition has been withdrawn.";
    return;
  }
  status.textContent="Verifying…";
  try{
    const data=await verified(row);
    if(current!==version)return;
    status.textContent=data.verses.length+" ayahs · Quran Foundation"+(data.edition?" · Saheeh International":"");
    const fragment=document.createDocumentFragment();
    for(const [key,arabic,translation] of data.verses){
      const section=document.createElement("section"),ar=element("p",arabic);
      ar.dir="rtl";ar.lang="ar";section.append(element("small",key),ar);
      if(translation){
        const en=element("p",translation.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi,"").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&nbsp;/g," "));
        en.lang="en";section.append(en);
      }
      fragment.append(section);
    }
    area.append(fragment);
    scrollTo(0,0);
    if(refresh)checkEdition(row,current).catch(error=>{
      if(current===version && error.name!=="AbortError")status.textContent+=" · Saved copy";
    });
  }catch{if(current===version)status.textContent="Couldn’t verify this download. Re-download the surah in Safw.";}
}
try{
  const rows=await list();
  rows.sort((a,b)=>a.s-b.s);
  for(const row of rows)select.add(new Option(row.s+". "+row.title+(row.english?" · Arabic + English":" · Arabic"),row.id));
  const id=new URLSearchParams(location.search).get("id");
  if(rows.some(row=>row.id===id))select.value=id;
  if(rows.length){
    const choose=()=>read(rows.find(row=>row.id===select.value));
    select.onchange=choose;
    window.addEventListener("online",()=>{
      const row=rows.find(x=>x.id===select.value);
      if(row)checkEdition(row,version).catch(()=>{});
    });
    await choose();
  }else status.textContent="Open Safw online to download your first surah.";
}catch{status.textContent="Offline storage is unavailable in this browser.";}
