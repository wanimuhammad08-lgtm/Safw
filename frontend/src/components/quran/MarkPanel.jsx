import {useState} from "react";
import {Link} from "react-router-dom";
import {collectionNames,useBookmarks} from "../../lib/bookmarks";
import {colors,entries} from "./practice";

export default function MarkPanel({practice,chapter,n,close}){
  const {data}=useBookmarks();
  const id=chapter.number+":"+n;
  const current=practice.data.marks[id];
  const [color,choose]=useState(current?.color || "mint");
  const [collection,name]=useState(current?.collection || "");
  const [end,extend]=useState(n);
  const names=new Set([...data.ayahs.flatMap(collectionNames),...entries(practice.data.marks).map(([,v])=>v.collection)].filter(Boolean));
  function apply(remove){
    if(practice.update(d=>{
      for(let i=n;i<=end;i++){
        const key=chapter.number+":"+i;
        const at=Math.max(Date.now(),(d.marks[key]?.at || 0)+1);
        d.marks[key]=remove?{deleted:true,at}:{color,collection:collection.trim(),at};
      }
    })) close();
  }
  return <div className="qr-scroll space-y-5 pb-4">
    <label className="flex items-center justify-between">Through verse
      <select className="bg-primary/5 rounded-lg px-3 py-2" value={end} onChange={e=>extend(+e.target.value)}>
        {Array.from({length:chapter.versesCount-n+1},(_,i)=><option key={i}>{i+n}</option>)}
      </select>
    </label>
    <div className="grid grid-cols-2 gap-2">{Object.entries(colors).map(([key,title])=>
      <button key={key} aria-pressed={color===key} className="rounded-lg p-3 aria-pressed:ring-2 ring-primary" data-mark={key} onClick={()=>choose(key)}>{title}</button>)}</div>
    <label className="block">Collection
      <input list="mark-groups" maxLength={60} value={collection} onChange={e=>name(e.target.value)} placeholder="Choose or create a collection" className="mt-2 block w-full rounded-lg border p-3"/>
      <datalist id="mark-groups">{[...names].map(item=><option key={item}>{item}</option>)}</datalist>
    </label>
    <div className="flex flex-wrap gap-4 items-center"><button className="qr-primary" onClick={()=>apply(false)}>Save highlight</button>
      {((current && !current.deleted) || end>n) && <button onClick={()=>apply(true)}>Remove highlight</button>}
      <Link to="/quran/practice?tab=highlights">All highlights</Link></div>
  </div>;
}
