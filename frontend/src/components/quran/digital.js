import {counts} from "./studyData";
const cache=new Map();
export const editions=[
  [831,"Roman Urdu · Abul Ala Maududi"],[54,"Urdu · Muhammad Junagarhi"],
  [234,"Urdu · Fatah Muhammad Jalandhari"],[85,"English · M.A.S. Abdel Haleem"],
  [19,"English · M. Pickthall"],[84,"English · T. Usmani"],
  [83,"Spanish · Isa Garcia"],[136,"French · Montada Islamic Foundation"]
];
export const scripts={v2:"Uthmani",indopak:"IndoPak",tajweed:"Tajweed",naskh:"Naskh"};
export function checkIndex(records,kind){
  if(!Array.isArray(records) || records.length!==6236)throw Error("Incomplete edition");
  const result=new Map();
  for(const item of records){
    const key=item.verse_key;
    if(result.has(key))throw Error("Repeated verse");
    let value;
    if(typeof kind==="number"){
      if(item.resource_id!==kind)throw Error("Unexpected translator");
      value=item.text;
    }else if(kind==="v2"){
      if(!Number.isInteger(item.v2_page)||item.v2_page<1||item.v2_page>604||!item.code_v2?.trim())throw Error("Page unavailable");
      value=[item.v2_page,item.code_v2];
    }else value=item[kind==="indopak"?"text_indopak":"text_uthmani_tajweed"];
    if(kind!=="v2" && !value?.trim())throw Error("Empty verse");
    result.set(key,value);
  }
  counts.forEach((n,i)=>{for(let j=1;j<=n;j++)if(!result.has((i+1)+":"+j))throw Error("Missing verse");});
  return result;
}
export async function digital(kind,signal){
  if(cache.has(kind))return cache.get(kind);
  const path=typeof kind==="number"?"translations/"+kind:
    "verses/"+({v2:"code_v2",indopak:"indopak",rules:"uthmani_tajweed"}[kind]);
  const response=await fetch("https://api.quran.com/api/v4/quran/"+path+"?fields=verse_key,page_number,v2_page,resource_id",
    {signal,credentials:"omit",referrerPolicy:"no-referrer"});
  if(!response.ok)throw Error("Edition unavailable");
  const data=await response.json();
  const result=checkIndex(data.translations||data.verses,kind);
  if(cache.size>=3)cache.delete(cache.keys().next().value);
  cache.set(kind,result);
  return result;
}

// Only consume the provider's known annotation grammar. Ignore malformed examples
// rather than silently repairing or displaying any broken markup as Quran text.
export function ruleSegments(text,tag){
  const stack=[],parts=[];
  for(const token of text.split(/(<[^>]+>)/)){
    if(!token)continue;
    const start=token.match(/^<tajweed class=([a-z_]+)>$/);
    if(start)stack.push(start[1]);
    else if(token==="<span class=end>")stack.push("end");
    else if(token==="</tajweed>"){
      if(!stack.length || stack.pop()==="end")return null;
    }else if(token==="</span>"){
      if(stack.pop()!=="end")return null;
    }else if(/[<>]/.test(token))return null;
    else parts.push([token,stack.includes(tag)]);
  }
  return stack.length?null:parts;
}
export function traceWords(text){
  const words=[];
  let prefix="";
  for(const token of text.trim().split(/\s+/)){
    if(/[\u0621-\u063a\u0641-\u064a\u0671]/u.test(token)){
      words.push(prefix+token);prefix="";
    }else if(words.length)words[words.length-1]+=" "+token;
    else prefix+=token+" ";
  }
  return words;
}
