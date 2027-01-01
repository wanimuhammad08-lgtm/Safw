import starts from "./pageStarts.json";
import {validKey,adjacent} from "./studyData";
import {pageWords} from "./pageMap";
import {hizbRanges} from "../../lib/hizbRanges";

import {wordAudio} from "./wordAudio";

// Two source rows split the vocative at the start and merge the last
// two words instead. Re-group only the matching input, never display text.
function matchingForms(key,source){
  const forms=source.map(w=>w.text_imlaei||w.text_uthmani);
  const at=key==="60:1"?0:key==="71:2"?1:-1;
  if(at<0 || forms[at]!=="يَا")return forms;
  const pair=forms.at(-2).trim().split(/\s+/u);
  if(pair.length!==2)return forms;
  forms.splice(at,2,forms[at]+" "+forms[at+1]);
  forms.splice(-2,1,...pair);
  return forms;
}
const order=k=>k.split(":").reduce((s,n)=>s*1000+Number(n),0);
const positions=starts.map(order);
export function pageFor(key){
  if(!validKey(key))return 1;
  const value=order(key);
  const page=positions.findIndex(x=>x>value);
  return page===-1?604:page;
}
export const firstKey=p=>starts[p-1];
export const parts=hizbRanges.filter((_,i)=>!(i%2)).map(([s,n])=>s+":"+n);
export const juzFor=key=>parts.filter(x=>order(x)<=order(key)).length;
export function pageRows(page,verses){
  let expected=firstKey(page);
  if(!expected || !Array.isArray(verses) || !verses.length)throw Error("No page data");
  const words=[],lines=[];
  let line;
  for(const v of verses){
    if(v.verse_key!==expected || v.page_number!==page || !v.words?.length)throw Error("Page mismatch");
    const [s,n]=expected.split(":").map(Number);
    expected=adjacent(expected,1);
    if(n===1){
      lines.push({chapter:s});
      line=null;
    }
    const source=pageWords(v);
    if(source.length<2)throw Error("Missing words");
    const forms=matchingForms(v.verse_key,source);
    for(const [i,w] of source.entries()){
      if(w.position!==i+1 || !Number.isInteger(w.line_number) || !w.text_uthmani || !w.id ||
         w.char_type_name!==(i===source.length-1?"end":"word"))throw Error("Word mismatch");
      if(!line || line.number!==w.line_number){
        line={number:w.line_number,items:[]};lines.push(line);
      }
      const end=w.char_type_name==="end";
      const item={key:v.verse_key,form:forms[i],audio:wordAudio(v,w),arabic:w.text_uthmani,indo:w.text_indopak_nastaleeq||w.text_indopak,
        glyph:w.v2_page===page?w.code_v2:null,at:words.length,pos:i+1,id:w.id,end,page};
      if(!end)words.push(item);
      line.items.push(item);
    }
  }
  if(expected!==(firstKey(page+1)||null))throw Error("Incomplete page");
  return {page,lines,words};
}
