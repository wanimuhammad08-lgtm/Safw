import { useState } from "react";
import { CalendarDays, RotateCcw } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import ToolPage from "@/components/ToolPage";
import { usePlace } from "@/components/PrayerLocation";
import { getAutoRegionOffset, HIJRI_MONTHS, formatHijriDate } from "@/lib/hijriDate";
import { convertDay, parseCalendarDay } from "@/lib/dateConversion";
import { dayAt, dayKey } from "@/lib/prayerSchedule";

const months = Array.from({length:12},(_,i)=>new Date(2000,i,1).toLocaleString("en",{month:"long"}));
const parts = date => ({year:date.getFullYear(),month:date.getMonth()+1,day:date.getDate()});

export default function DateConverter() {
  const {place} = usePlace();
  const [params] = useSearchParams();
  const today = dayAt(Date.now(),place);
  const [hijri, setHijri] = useState(false);
  const [fields,setFields] = useState(()=>parts(parseCalendarDay(params.get("date")) || today));
  const offset = getAutoRegionOffset(place?.lat,place?.lng);
  const result = convertDay(fields,hijri,offset);
  function switchMode(next) {
    if (next===hijri) return;
    const match = result || convertDay(parts(today),false,offset);
    setFields(next ? match.h : parts(match.date));
    setHijri(next);
  }
  const field = name => ({value:fields[name],onChange:e=>setFields({...fields,[name]:e.target.value==="" ? "" : Number(e.target.value)})});
  return <ToolPage title="Date Converter" eyebrow="Calendar" className="sf-convert" actions={<button className="dg-round cream" aria-label="Reset to current date" onClick={()=>{setHijri(false);setFields(parts(today));}}><RotateCcw size={17}/></button>}>
    <div className="tool-switch">
      <button aria-pressed={!hijri} onClick={()=>switchMode(false)}>Gregorian → Hijri</button>
      <button aria-pressed={hijri} onClick={()=>switchMode(true)}>Hijri → Gregorian</button>
    </div>
    <section className="tool-card">
      <h2 className="mb-4 font-semibold">{hijri?"Hijri":"Gregorian"} date</h2>
      <div className="date-fields">
        <label>Day<input type="number" inputMode="numeric" min={1} max={hijri?30:31} {...field("day")}/></label>
        <label>Month<select {...field("month")}>{(hijri?HIJRI_MONTHS:months).map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select></label>
        <label>Year<input type="number" inputMode="numeric" min={hijri?1:623} max={9999} {...field("year")}/></label>
      </div>
    </section>
    <div aria-live="polite" className="my-4">
      {result ? <div className="tool-result">
        <small>{result.date.toLocaleString("en",{weekday:"long"})}</small>
        <p className="mt-1 text-2xl font-semibold">{hijri?result.date.toLocaleDateString("en-GB",{dateStyle:"long"}):formatHijriDate(result.h)}</p>
        <Link to={"/more/calendar?date="+dayKey(result.date)} className="mt-6 inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4"><CalendarDays size={16}/>View in calendar</Link>
      </div> : <p role="alert">Enter a valid date. Check the month length and year.</p>}
    </div>
    <p className="sf-hint">Using the calendar adjustment of {offset>0?"+":""}{offset} {Math.abs(offset)===1?"day":"days"}. Local moon sightings may differ. <Link className="underline" to="/more/calendar">Adjust dates</Link></p>
  </ToolPage>;
}
