import { useEffect,useState } from "react";
import { API } from "../../lib/api";

export async function libraryRequest(path,signal,raw=false){
  const response=await fetch(API+"/quran/library/"+path,{signal,credentials:"omit",cache:"no-store"});
  if(!response.ok)throw Object.assign(Error("Resource unavailable"),{status:response.status});
  if(raw)return response.arrayBuffer();
  const data=await response.json();
  if(data.source!=="quran-foundation")throw Error("Missing source");
  return data;
}

export function useResource(path){
  const [request,set]=useState({});
  const [attempt,reload]=useState(0);
  useEffect(()=>{
    if(!path)return;
    const controller=new AbortController();
    libraryRequest(path,controller.signal).then(data=>{
      if(!controller.signal.aborted)set({data,path});
    }).catch(error=>{if(!controller.signal.aborted)set({path,error});});
    return ()=>controller.abort();
  },[path,attempt]);
  return {...(request.path===path?request:{}),retry:()=>{set({});reload(n=>n+1);}};
}
