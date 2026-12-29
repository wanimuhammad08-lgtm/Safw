import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import fs from "node:fs";
import { defaults,timeline,positionAt,verseTiming,recordingFits,audioUrl } from "./reader";
import Player from "./Player";
import {WordTip} from "./Words";
import {qurancom} from "../../lib/qurancom";
vi.mock("../../lib/qurancom",()=>({qurancom:{chapterAudio:vi.fn(),verseAudio:vi.fn()}}));
const dir=process.env.SAFW_AUDIT_DIR+"/";
const read=name=>JSON.parse(fs.readFileSync(dir+name+".json","utf8"));
const chapters=process.env.SAFW_AUDIT_DIR?read("chapters").chapters:[], data=chapters.map(ch=>read("0_"+ch.id).map(([verse_key,n],i)=>({verse_key,verse_number:i+1,words:Array.from({length:n},(_,j)=>({position:j+1,char_type_name:"word"}))})));
const files=new Set(process.env.SAFW_AUDIT_DIR?fs.readdirSync(dir+"media"):[]);
const media=(r,c,n=0)=>files.has(r+"_"+c+"_"+n+".json")?read("media/"+r+"_"+c+"_"+n).length:0;
const reciters=process.env.SAFW_AUDIT_DIR?read('recitations').recitations:[];
const status=()=>{};
test.skipIf(!process.env.SAFW_AUDIT_DIR)("real Safw player and tooltip against the full Quran timing snapshot",async()=>{
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 for(const fn of ["pause","load","play"]) vi.spyOn(window.HTMLMediaElement.prototype,fn).mockImplementation(fn==="play"?()=>Promise.resolve():()=>{});
 vi.spyOn(window.HTMLMediaElement.prototype,'readyState','get').mockReturnValue(4);
 const results=[],unavailable=[],invalid=[],extra=[],ui=[];
 const prefs={...defaults,playTip:true,follow:false};
 const host=document.createElement('div');document.body.append(host);
 const root=createRoot(host);
 for(let r=1;r<=12;r++){
   const map=new Map(read(r+"_0").map(row=>[row.verse_key,row]));
   expect(map.size).toBe(6236);
   for(let c=1;c<=114;c++){
     const verses=data[c-1],chapter=![8,11].includes(r)?read(r+"_"+c):null;
     const ms=media(r,c,chapter?0:1);
     const full=timeline(chapter,verses);
     const track=full&&recordingFits(full,ms/1000,true)?full:null;
     const record={r,c,name:chapters[c-1].name_simple,mode:!chapter?'Verse catalog':!full?'Verse fallback (timeline)':!track?'Verse fallback (duration)':'Chapter',mediaMs:ms,total:verses.length,paired:0,verified:0,cues:0,groups:0,missing:0,ui:0};
     if(!ms)invalid.push([r,c,'unreadable']);
     let sample;
     for(let i=0;i<verses.length;i++){
       const v=verses[i], key=v.verse_key, verse=map.get(key), n=i+1;
       if(!verse?.url)throw Error(key+' '+r);
       const alt=verseTiming(verse,n,v);
       const useVerse=!track||track[i].partial && (!alt[0].partial || (!track[i].segments.length && alt[0].segments.length));
       let list=track, entry=track?.[i];
       const len=useVerse?media(r,c,n):0;
       if(useVerse && (alt[0].segments.length || !track)){
         if(track)record.paired++;
         list=alt;entry=alt[0];
         if(len&&!recordingFits(list,len/1000,false))entry.segments=[];
         if(!len && (!verse.duration||entry.segments.at(-1)?.[2]>verse.duration*1000+1000))extra.push([r,c,n]);
       }
       if(!entry.segments.length){record.missing++;unavailable.push([r,key]);continue}
       record.verified++;
       if(!sample || (useVerse && track && !sample.useVerse))sample={n,v,entry,useVerse,len};
       const covered=new Set();
       for(const [first,from,to,last] of entry.segments){
         for(let j=first;j<=last;j++)covered.add(j);
         if(first!==last)record.groups++;
         for(const at of [from,(from+to)/2,to-.01]){
           const p=positionAt(list,at);
           if(p.verse!==n||p.word!==first||(p.through??p.word)!==last)invalid.push([r,key,at,p]);
         }
         record.cues++;
       }
       if(covered.size!==v.words.length)extra.push([r,key,'partial']);
     }
     if(sample){
       const {n,v,entry,useVerse,len}=sample;
       const area=createRef(),handle=createRef();
       const selected={...prefs,reciter:r,playTip:c%2===1};
       qurancom.chapterAudio.mockResolvedValue(chapter);
       qurancom.verseAudio.mockImplementation(async(key,id)=>{if(id!==r)throw Error('wrong reciter');return map.get(key)});
       await act(async()=>root.render(<div key={r+'-'+c} ref={area}>
         <div data-chapter={c}><div data-ayah-row={n}>{v.words.map(w=><button key={w.position} className="qr-word" data-word={w.position} data-meaning={'word'+w.position}/>)}</div></div>
         <WordTip container={area} prefs={selected}/>
         <Player ref={handle} area={area} status={status} prefs={selected} verses={verses} number={c} name={record.name} reciters={reciters}/>
       </div>));
       const audio=host.querySelector('audio');
       Object.defineProperty(audio,'duration',{get(){return audio.src===audioUrl(chapter?.audio_url)?ms/1000:len?len/1000:NaN}});
       for(const w of host.querySelectorAll('[data-word]'))w.getBoundingClientRect=()=>({top:220,bottom:260,width:44,left:152});
       await act(async()=>{handle.current.start(n);});
       await act(async()=>{audio.ondurationchange();});
       if(audio.src!==audioUrl(useVerse?map.get(v.verse_key).url:chapter.audio_url))invalid.push([r,c,'wrong file']);
       const cues=entry.segments;
       for(const [first,start,end,last] of new Set([cues[0],cues.at(-1)])){
         await act(async()=>{audio.currentTime=(start+end)/2000;audio.ontimeupdate()});
         const tip=host.querySelector('.qr-tip'),words=Array.from({length:last-first+1},(_,j)=>first+j);
         if((selected.playTip?(tip.hidden||tip.textContent!==words.map(j=>'word'+j).join(' ')):!tip.hidden)||Array.from(host.querySelectorAll('.spoken'),b=>+b.dataset.word).join()!==words.join())ui.push([r,c,n,first,last,tip.textContent]);
         record.ui++;
       }
       await act(async()=>handle.current.toggle());
       if(!host.querySelector('.qr-tip').hidden || host.querySelector('.spoken'))ui.push([r,c,'pause']);
     }
     results.push(record);
   }
   console.log('Completed',r,results.length,ui.length,invalid.length);
 }
 await act(async()=>root.unmount());host.remove();
 fs.writeFileSync(dir+'checked-latest.json',JSON.stringify({results,invalid,ui,unavailable,extra}));
 expect(results.length).toBe(1368);
 expect(invalid.length).toBe(0);
 expect(ui.length).toBe(0);
},600000);
