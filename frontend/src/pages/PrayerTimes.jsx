import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, CloudSun, Moon, MoonStar, SlidersHorizontal, Sun, Sunrise, Sunset } from "lucide-react";
import { CALC_METHODS, JURISTIC_METHODS } from "@/lib/prayerTimes";
import { usePlace, useSchedule } from "@/components/PrayerLocation";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PrayerCard, PrayerExtras } from "@/components/PrayerCard";
import { parseCalendarDay } from "@/lib/dateConversion";
import { addDays, dayKey, events, lastThirdStart, hijriDate, scheduleFor } from "@/lib/prayerSchedule";

const icons = [MoonStar, Sunrise, Sun, CloudSun, Sunset, Moon];
const fullDate = date => date.toLocaleDateString("en-GB",{day:"numeric", month:"long", year:"numeric"});

function DayStrip({date, select}) {
  const strip = useRef(null);
  const dateMs = date.getTime();
  useEffect(() => {
    const el = strip.current;
    const active = el.querySelector("[aria-pressed=true]");
    const center = () => {
      el.scrollLeft = active.offsetLeft - (el.clientWidth - active.clientWidth) / 2;
    };
    center();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(center);
    observer.observe(el);
    return () => observer.disconnect();
  }, [dateMs]);
  return <div className="flex items-center">
    <button className="dg-round shrink-0" aria-label="Previous day" onClick={() => select(addDays(date,-1))}><ChevronLeft size={19}/></button>
    <div className="day-strip" ref={strip}>
      {Array.from({length:31},(_,i) => {
        const day = addDays(date,i-15);
        return <button key={day.getTime()} onClick={() => select(day)} aria-pressed={i===15} aria-label={fullDate(day)}>
          {day.toLocaleDateString("en-GB",{weekday:"short"})}<b>{day.getDate()}</b>
        </button>;
      })}
    </div>
    <button className="dg-round shrink-0" aria-label="Next day" onClick={() => select(addDays(date,1))}><ChevronRight size={19}/></button>
  </div>;
}

export default function PrayerTimes() {
  const {place,picker,dialog,choose} = usePlace();
  const live = useSchedule(place);
  const [params, setParams] = useSearchParams();
  const chosen = parseCalendarDay(params.get("date"));
  const select = day => {
    setParams(day && dayKey(day)!==dayKey(live.today) ? {date:dayKey(day)} : {}, {replace:true,preventScrollReset:true});
  };
  const date = chosen || live.today;
  const isToday = date.getTime() === live.today.getTime();
  const start = useRef(null);
  const method = CALC_METHODS.find(m => m.id === live.method) || CALC_METHODS[0];
  const school = JURISTIC_METHODS.find(m => m.id === live.school) || JURISTIC_METHODS[0];
  const forDay = d => scheduleFor(d,place,live.method,live.school);
  const times = isToday || !place ? live.times : forDay(date);
  const sunset = times?.sunset.ms;
  const dawn = !isToday && place && forDay(addDays(date,1)).fajr.ms;
  const third = isToday ? live.third : lastThirdStart(sunset,dawn);
  function swipe(e) {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    start.current = null;
    if (Math.abs(dx) > Math.max(45,Math.abs(dy)*1.5)) select(addDays(date,dx < 0 ? 1 : -1));
  }

  return <div className="mx-auto max-w-2xl sf-prayer">
    {dialog}
    <div className="page-heading">
      <h1>Prayer times</h1>
      <div className="prayer-controls">
        {picker}
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" className="dg-round" aria-label="Prayer settings" title="Prayer settings">
              <SlidersHorizontal size={20} />
            </button>
          </DialogTrigger>
          <DialogContent className="prayer-settings max-h-[85dvh] overflow-y-auto rounded-2xl sm:max-w-md">
            <DialogTitle>Prayer settings</DialogTitle>
            <DialogDescription>Changes apply to your daily and monthly prayer times on this device.</DialogDescription>
            <div className="grid gap-4 text-sm">
              {[[CALC_METHODS,"Calculation methods",method,live.changeMethod],[JURISTIC_METHODS,"Juristic methods",school,live.changeSchool]].map(([options,label,selected,change]) =>
                <label key={label} className="min-w-0 font-semibold">{label}
                  <select aria-label={label} className="my-2 block w-full truncate rounded-xl border bg-background p-3 text-base font-medium" value={selected.id} onChange={e => change(e.target.value)}>
                    {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                  <span className="block font-normal leading-relaxed text-muted-foreground">
                    {selected.shadowFactor ?
                      "Asr begins when the shadow equals "+(selected.shadowFactor===2 ? "twice " : "")+"the object’s height plus its noon shadow." :
                      "Fajr "+method.fajrAngle+"° · Isha "+(method.ishaMinutes ? method.ishaMinutes+" minutes after Maghrib" : method.ishaAngle+"°")+
                      (method.id === "umm_al_qura" ? " (120 minutes in Ramadan)" : "")+
                      (method.maghribAngle ? " · Maghrib "+method.maghribAngle+"°" : "")}
                  </span>
                </label>)}
              <p className="text-xs leading-relaxed text-muted-foreground">Calculated from <a className="underline" href="https://api.aladhan.com/v1/methods" target="_blank" rel="noreferrer">published angles</a> and <a className="underline" href="https://praytimes.org/docs/calculation" target="_blank" rel="noreferrer">solar conventions</a>. Check local timetables for regional adjustments.</p>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
    {!times ? <PrayerCard schedule={live} choose={choose}/> : <>
      <div className="sf-title">
        <div aria-live="polite">
          <div className="sf-kicker">{isToday ? "Today" : date.toLocaleDateString("en-GB", {weekday:"long"})}</div>
          <strong className="text-base">{fullDate(date)}</strong>
          <p className="text-muted-foreground">{hijriDate(date,place)}</p>
        </div>
        {isToday && live.next && <div className="sf-next"><div className="sf-kicker">Next · {live.next.name}</div><strong>{live.next.time}</strong></div>}
        {!isToday && <button className="city" onClick={() => select(null)}>Reset date</button>}</div>
      <DayStrip date={date} select={select}/>
      <div className="prayer-list" onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = {x:e.clientX,y:e.clientY};
      }} onPointerUp={swipe} onPointerCancel={() => {start.current=null;}}>
        {events.map((key,i) => {
          const Icon = icons[i];
          return <div key={key} aria-current={isToday && live.current?.icon===key}>
            <Icon size={20}/>{times[key].name}
            {isToday && live.next?.ms === times[key].ms && <small>Next</small>}
            <b className="ml-auto tabular-nums">{times[key].time}</b>
          </div>;
        })}
      </div>
      <PrayerExtras schedule={{times,third}} place={place}/>
      <Link className="cream mt-6 flex items-center gap-3 p-4" to={isToday?"/prayer-times/monthly":"/prayer-times/monthly?month="+(date.getMonth()+1)+"&year="+date.getFullYear()}>
        <CalendarDays size={20}/> Monthly timetable <ChevronRight size={18} className="ml-auto"/>
      </Link>
    </>}
  </div>;
}
