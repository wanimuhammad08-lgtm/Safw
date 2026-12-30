import {list,verified,replaceCurrent} from "./store.js";
const byId=id=>document.getElementById(id);
let size=32,translationSize=18,version=0;
try{
 const pref=JSON.parse(localStorage.getItem("safw:reader:1")||"{}");
 if(Number.isFinite(pref.size))size=pref.size;
 if(Number.isFinite(pref.translationSize))translationSize=pref.translationSize;
}catch{}
function resizeTranslation(step){
 translationSize=Math.max(14,Math.min(36,translationSize+step));
 document.documentElement.style.setProperty("--translation",translationSize+"px");
 byId("minus").disabled=translationSize===14;
 byId("plus").disabled=translationSize===36;
}
byId("minus").onclick=()=>resizeTranslation(-1);
byId("plus").onclick=()=>resizeTranslation(1);
resizeTranslation(0);resize(0);
byId("mode").onchange=e=>document.body.dataset.mode=e.target.value;
const names={v2:"Uthmani",indopak:"IndoPak",naskh:"Naskh",tajweed:"Tajweed"};
const label=row=>[names[row.script]||"Naskh",row.titleEdition || (row.english?"Saheeh International":"Arabic only")].join(" · ");
const loaded=new Map();
async function pageFont(script,resource){
 const key=script+"-"+resource.page;
 if(loaded.get(key)===resource.sha)return key;
 if(!resource.url.startsWith("https://verses.quran.com/fonts/quran/hafs/"))throw Error();
 const cache=await caches.open("safw-reader-fonts-v1");
 const file=await cache.match(resource.url);
 if(!file)throw Error();
 const buffer=await file.arrayBuffer();
 const hash=await crypto.subtle.digest("SHA-256",buffer);
 if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("")!==resource.sha)throw Error();
 const face=await new FontFace(key,buffer).load();
 document.fonts.add(face);loaded.set(key,resource.sha);
 return key;
}
function text(body){
 return body.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi,"").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&nbsp;/g," ");
}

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
  if(row.script){
    status.textContent+=" · Updated edition available. Download again in Safw.";
    return;
  }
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
    const extra=data.extra;
    const fontNames=new Map();
    let fallback=false;
    for(const f of extra?.fonts||[]){
      if(current!==version)return;
      try{fontNames.set(f.page,await pageFont(extra.script,f));}catch{fallback=true;}
    }
    if(current!==version)return;
    const translated=!!(extra?.id||data.edition);
    byId("mode").querySelector('[value="translation"]').disabled=!translated;
    if(!translated && byId("mode").value==="translation")byId("mode").value="verse";
    document.body.dataset.mode=byId("mode").value;
    byId("translationTools").hidden=!translated;
    status.textContent=data.verses.length+" ayahs · "+label(row)+(fallback?" · Font unavailable. Showing the verified Arabic in Naskh.":"");
    const fragment=document.createDocumentFragment();
    let lastPage;
    for(const [i,[key,arabic,translation]] of data.verses.entries()){
      const [,style,tr]=extra?.lines[i]||[];
      const page=Array.isArray(style)?style[0]:0;
      const family=fontNames.get(page);
      if(page && lastPage && lastPage!==page)fragment.append(element("div",lastPage));
      lastPage=page;
      const section=document.createElement("section");
      const ar=element("p",family?(page?style[1]:style):arabic);
      ar.dir="rtl";ar.lang="ar";
      if(family){
        ar.style.fontFamily=family;
        if(page)ar.textContent=style[1].replace(/ (\S+)$/,"\u00a0$1");
        ar.setAttribute("aria-label",arabic);
      }
      section.append(element("small",key),ar);
      if(!family||!page){
        const end=element("bdi","﴿"+(i+1).toLocaleString("ar-EG")+"﴾");
        end.className="end";end.dir="ltr";
        ar.append("\u00a0",end);
      }
      if(tr||translation){
        const en=element("p",tr||text(translation));
        en.className="meaning";en.dir="auto";
        en.lang=({831:"ur-Latn",54:"ur",234:"ur",83:"es",136:"fr"})[extra?.id]||"en";
        section.append(en);
      }
      fragment.append(section);
    }
    if(lastPage)fragment.append(element("div",lastPage));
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
  for(const row of rows)select.add(new Option(row.s+". "+row.title+" · "+label(row),row.id));
  const id=new URLSearchParams(location.search).get("id");
  if(rows.some(row=>row.id===id))select.value=id;
  if(rows.length){
    const choose=()=>read(rows.find(row=>row.id===select.value));
    select.onchange=()=>{history.replaceState(null,"","?id="+encodeURIComponent(select.value));choose();};
    window.addEventListener("online",()=>{
      const row=rows.find(x=>x.id===select.value);
      if(row)checkEdition(row,version).catch(()=>{});
    });
    await choose();
  }else status.textContent="Open Safw online to download your first surah.";
}catch{status.textContent="Offline storage is unavailable in this browser.";}
