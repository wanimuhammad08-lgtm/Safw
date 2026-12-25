import { useMemo, useState, useEffect } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, FileText, Share2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlace, useSchedule } from "@/components/PrayerLocation";
import { CALC_METHODS, JURISTIC_METHODS } from "@/lib/prayerTimes";
import { dayKey } from "@/lib/prayerSchedule";
import { prayerColumns, timetable, timetableImage } from "@/lib/timetable";

function ShareMonth({data,close}) {
  const [night,paint]=useState(false);
  const [image,setImage]=useState(null);
  const [busy,setBusy]=useState(false);
  const [failed,fail]=useState(false);
  const filename="Safw-"+data.title.replace(" ","-");
  useEffect(()=>{
    let active=true,url;
    setImage(null);fail(false);
    timetableImage(data,night).then(blob=>{
      if(!active)return;
      url=URL.createObjectURL(blob);
      setImage({url,file:new File([blob],filename+".png",{type:"image/png"})});
    }).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
  },[data,night,filename]);
  async function pdf(){
    setBusy(true);
    try{
      const {jsPDF}=await import("jspdf");
      const doc=new jsPDF({format:"a4",unit:"mm"});
      doc.addImage(new Uint8Array(await image.file.arrayBuffer()),"PNG",5,7,200,282.75,undefined,"FAST");
      doc.save(filename+".pdf");
    }catch{toast.error("PDF unavailable. Save the image instead.");}
    finally{setBusy(false);}
  }
  async function send(){
    try{await navigator.share({title:data.title+" · "+data.city,files:[image.file]});}
    catch(e){if(e.name!=="AbortError")toast.error("Sharing unavailable. Save the image instead.");}
  }
  return <Dialog open onOpenChange={v=>{if(!v)close();}}>
    <DialogContent className="sf-sheet share-month">
      <DialogTitle>Share timetable</DialogTitle>
      <div className="sheet-reader">
        <DialogDescription>{data.city} · {data.title} · All {data.rows.length} days</DialogDescription>
        <div className="my-3 flex justify-center gap-2">
          {["Ivory","Night"].map((color,i)=><button key={color} className="rounded-full border px-5 py-2 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground" aria-pressed={night===!!i} onClick={()=>paint(!!i)}>{color}</button>)}
        </div>
        {image?<img className="mx-auto max-h-[44dvh] rounded-lg border" src={image.url} alt={"Full monthly timetable for "+data.title}/>:
          <p role="status">{failed?"Image unavailable. Please reopen the preview.":"Preparing timetable…"}</p>}
        {image && <div className="month-actions">
          {navigator.canShare?.({files:[image.file]}) && <button onClick={send}><Share2 size={17}/>Share</button>}
          <a className="download" download={image.file.name} href={image.url}><Download size={17}/>Save PNG</a>
          <button onClick={pdf} disabled={busy}><FileText size={17}/>{busy?"Saving…":"Save PDF"}</button>
        </div>}
      </div>
    </DialogContent>
  </Dialog>;
}

export default function MonthlyTimetable(){
  const {place,picker,dialog}=usePlace();
  const {today,method,school}=useSchedule(place);
  const [params,setParams]=useSearchParams();
  const [sharing,share]=useState(false);
  const nowKey=dayKey(today);
  const m=Number(params.get("month")), y=Number(params.get("year"));
  const fixed=Number.isInteger(m)&&m>=1&&m<=12&&Number.isInteger(y)&&y>=1000&&y<=9999;
  const month=fixed?m:today.getMonth()+1,year=fixed?y:today.getFullYear();
  const title=new Date(year,month-1,1).toLocaleDateString("en-GB",{month:"long",year:"numeric"});
  const data=useMemo(()=>{
    if(!place)return null;
    const rows=timetable(year,month,place,method,school);
    return {title,city:place.name,rows,today:nowKey,range:[...new Set(rows.map(r=>r.month))].join(" – "),
      method:CALC_METHODS.find(o=>o.id===method)?.name||method,school:JURISTIC_METHODS.find(o=>o.id===school)?.name||school};
  },[title,month,year,place,method,school,nowKey]);
  function move(delta){
    const d=new Date(year,month-1+delta,1);
    const current=d.getFullYear()===today.getFullYear() && d.getMonth()===today.getMonth();
    setParams(current ? {} : {month:d.getMonth()+1,year:d.getFullYear()},{replace:true});
  }
  return <div className="sf-month mx-auto max-w-4xl">
    {dialog}
    <div className="page-heading">
      <Link aria-label="Prayer times" to="/prayer-times" className="dg-round"><ArrowLeft size={19}/></Link>
      <h1>Monthly timetable</h1>
      <button className="dg-round" onClick={()=>share(true)} aria-label="Share timetable" disabled={!place}><Share2 size={19}/></button>
    </div>
    <div className="mb-4 flex items-center justify-between gap-2">
      {picker}
      <div className="flex items-center">
        <button className="dg-round" aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
        <h2 className="text-center font-semibold">{title}</h2>
        <button className="dg-round" aria-label="Next month" onClick={()=>move(1)}><ChevronRight size={18}/></button>
      </div>
    </div>
    {data ? <>
      <p className="mb-4 text-center text-sm text-muted-foreground">{data.range} · 24-hour time</p>
      <div className="overflow-hidden rounded-2xl border bg-card">
        <table aria-label={title+" in "+data.city}>
          <thead><tr>{["Date","Hijri",...prayerColumns].map((name,i)=><th scope="col" key={name}>
            {i===3||i===6?<><span className="hidden sm:inline">{name}</span><abbr className="sm:hidden" title={name}>{name.slice(0,3)}</abbr></>:name}
          </th>)}</tr></thead>
          <tbody>{data.rows.map(row=><tr key={row.key} aria-current={row.key===nowKey?"date":undefined}>
            <th scope="row"><Link to={row.key===nowKey?"/prayer-times":"/prayer-times?date="+row.key}><span>{row.weekday} </span>{row.day}</Link></th>
            <td title={[row.month,...row.events].join(" · ")}>{row.hijri}{!!row.events.length && <sup>•</sup>}</td>
            {row.times.map((time,i)=><td key={i}>{time}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{data.method} · {data.school}</p>
      {sharing && <ShareMonth data={data} close={()=>share(false)}/>}
    </>:<p className="cream p-5">Choose your location to see this month’s timetable.</p>}
  </div>;
}
