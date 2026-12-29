import {act} from "react";
import {createRoot} from "react-dom/client";
import {MemoryRouter} from "react-router-dom";
import Hifz from "./Hifz";
import {emptyPractice} from "./practice";

const playback=vi.hoisted(()=>({}));
vi.mock("./Recitation",()=>({Recitation:class {
  constructor(audio,options,emit){playback.emit=emit;}
  start(n){playback.emit({active:true,playing:true,verse:n});}
  destroy(){}
}}));
vi.mock("../../lib/qurancom",()=>({qurancom:{verses:async()=>[1,2].map(n=>({
  verse_number:n,verse_key:"1:"+n,text_uthmani:"test "+n,page_number:1,words:[
    {char_type_name:"word",position:1,text_uthmani:"test "+n},
    {char_type_name:"end",position:2,text_uthmani:n===1?"١":"٢"}
  ]
}))}}));

test("playing a range keeps full reveal and rates the final verse after stopping",async()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const host=document.createElement("div");
  const root=createRoot(host);
  const data=emptyPractice();
  const practice={data,update:fn=>{fn(data);return true;}};
  const press=name=>act(()=>Array.from(host.querySelectorAll("button")).find(b=>b.textContent===name).click());
  try{
    await act(async()=>root.render(<MemoryRouter><Hifz practice={practice} params={new URLSearchParams()}
      chapters={[{number:1,numberOfAyahs:2,englishName:"Test"}]} reciters={[]}/></MemoryRouter>));
    expect(host.querySelector(".qr-word")).toBeNull();
    press("Reveal ayah");
    press("Listen");
    act(()=>playback.emit({verse:2,word:1}));
    expect(host.querySelector(".spoken").textContent).toContain("test 2");
    act(()=>playback.emit({active:false,verse:0,word:null}));
    expect(data.session.n).toBe(2);
    press("Good");
    expect(data.reviews["1:2"].rating).toBe("Good");
    expect(data.reviews["1:1"]).toBeUndefined();
    press("Undo");
    expect(data.reviews["1:2"].deleted).toBe(true);
  }finally{act(()=>root.unmount());}
});
