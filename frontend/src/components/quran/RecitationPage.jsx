import {useLayoutEffect,useRef,useState} from "react";
import {usePageFont} from "./Words";
import repeated from "./repeated.json";
export function phraseStart(w){
  return repeated[w.key]?.find(n=>w.pos>=n && w.pos<n+3);
}
export default function RecitationPage({data,chapterNames,script,position,preview,peek,show,marks,similar,settings,select,turn,problem}){
  const root=useRef(null),touch=useRef(null);
  const font=usePageFont(data.page,{script,font:"v2",mode:"reading"},root);
  const [scale,fit]=useState(settings.size);
  const family=font || (script==="indopak"?"SafwIndoPak, SafwStudy":"QpcHafs, SafwStudy");
  useLayoutEffect(()=>{
    const host=root.current;
    function measure(){
      const lines=Array.from(host.querySelectorAll(".rc-line"));
      const width=host.clientWidth;
      if(!width)return;
      const needed=Math.max(1,...lines.map(l=>Array.from(l.children).reduce((sum,b)=>
        sum+b.getBoundingClientRect().width/parseFloat(getComputedStyle(b).fontSize),0)+.11*(l.children.length-1)));
      fit(Math.max(1,Math.min(settings.size,(width-4)/needed)));
    }
    const watch=new ResizeObserver(measure);
    watch.observe(host);
    document.fonts.ready.then(measure);
    measure();
    return ()=>watch.disconnect();
  },[family,data,settings.size]);
  useLayoutEffect(()=>{
    const host=root.current;
    const reader=host.closest(".rc");
    // A hint moves the eye without moving the scored recitation position.
    // Account for the sticky controls and late page-font changes.
    const hints=host.querySelectorAll(".hinted");
    const active=(!preview && hints.length?hints[hints.length-1]:null) ||
      host.querySelector('[aria-current="step"]') || host.querySelector(".rc-line:last-child button:last-child");
    if(!active || !reader)return;
    const top=(reader.querySelector(".rc-head")?.getBoundingClientRect().bottom||0)+10;
    const bottom=(reader.querySelector(".rc-dock")?.getBoundingClientRect().top||window.innerHeight)-10;
    const box=active.getBoundingClientRect();
    if(box.top<top || box.bottom>bottom)active.scrollIntoView({block:"center",behavior:"instant"});
  },[data,position,preview,peek,show,scale,family]);
  return <div className="rc-text" ref={root} lang="ar" dir="rtl" style={{"--rc-font":family,"--rc-size":scale+"px"}}
    onTouchStart={e=>{touch.current=e.touches.length===1?e.touches[0]:null;}}
    onTouchEnd={e=>{
      const start=touch.current;
      if(!start)return;
      const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;
      touch.current=null;
      if(Math.abs(x)>65 && Math.abs(y)<Math.abs(x)*.45)turn(x>0?1:-1);
    }}>
    {data.lines.map((line,i)=>{
      if(line.chapter)return <div key={i} className="rc-surah">
        <h2>{chapterNames[line.chapter-1]?.name||chapterNames[line.chapter-1]?.englishName||line.chapter}</h2>
        {![1,9].includes(line.chapter) && settings.bismillah && <div>{settings.bismillah}</div>}
      </div>;
      return <div className={"rc-line"+(data.page<=2 || line.items.length<=3?" compact":"")} key={i}>
        {line.items.map(w=>{
          const glyph=font && w.glyph;
          const label=script==="indopak" && w.indo?w.indo:w.arabic;
          const current=!w.end && w.at===position+preview;
          const correction=current && !!problem;
          const hidden=!correction && !show && !w.end && w.at>=position+preview && w.at>=peek;
          const mark=marks.get(w.key+":"+w.pos);
          const style={fontFamily:glyph || script==="indopak"?family:"QpcHafs, SafwStudy"};
          return <button key={w.id} type="button" style={style} aria-current={current?"step":undefined}
            aria-label={w.end?"Ayah "+w.key:hidden?"Hint for "+w.key+", word "+w.pos:label+" · "+w.key}
            data-frequency={mark>2?3:mark||undefined} className={[correction?"correction":"",w.end?"end":"",hidden?"covered":"",current?"current":"",
              !show && w.at>=position && w.at<peek && !w.end?"hinted":"",
              !w.end && similar && phraseStart(w)?"similar":"",mark&&!w.end?"marked":"",
              !w.end && w.at>=position && w.at<position+preview?"tentative":""].join(" ")}
            onClick={()=>select(w,hidden)}>
            <span aria-hidden="true">{glyph || (w.end?"﴿"+label+"﴾":label)}</span>
          </button>;
        })}
      </div>;
    })}
  </div>;
}
