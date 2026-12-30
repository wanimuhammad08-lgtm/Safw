import {wordRules} from "./guideIndex";

const tags=new Set(wordRules.map(t=>t[0]));
export function teacherWords(rows){
  if(!Array.isArray(rows)||rows.length<2||rows.at(-1).char_type_name!=="end")throw Error();
  return rows.slice(0,-1).map((w,i)=>{
    if(w.position!==i+1||!w.text_uthmani || w.char_type_name!=="word"||!w.id)throw Error();
    const parts=[],active=[],rules=new Set();
    let safe=true;
    for(const piece of (w.text_uthmani_tajweed||"").split(/(<[^>]+>)/u)){
      const tag=piece.match(/^<rule class=([a-z_-]+)>$/)?.[1];
      if(tag)active.push(tag);
      else if(piece==="</rule>"){if(!active.pop())safe=false;}
      else if(/[<>]/.test(piece))safe=false;
      else if(piece){
        const labels=active.filter(t=>tags.has(t));
        labels.forEach(t=>rules.add(t));parts.push([piece,labels]);
      }
    }
    if(active.length||!safe||!parts.length)return {...w,parts:[[w.text_uthmani,[]]],rules:[]};
    return {...w,parts,rules:[...rules]};
  });
}
