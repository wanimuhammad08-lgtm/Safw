import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ToolPage from "@/components/ToolPage";
import { parseCalendarDay } from "@/lib/dateConversion";
import { ArrowRightLeft, ChevronLeft, ChevronRight, CalendarDays, List, Bell, SlidersHorizontal } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { gregorianToHijri, HIJRI_MONTHS, LAST_NIGHTS, getStrictIslamicEvents, fetchUpcomingEvents } from "@/lib/hijriDate";
import { usePlace, useSchedule } from "@/components/PrayerLocation";
import { hijriDate, dayKey, addDays } from "@/lib/prayerSchedule";

const weekdays = ["Mo","Tu","We","Th","Fr","Sa","Su"];
const longDate = day => day.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});

function DateAdjustment({date,place,offset,change}) {
  const [open,setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger className="date-adjust"><SlidersHorizontal size={17}/>Adjust dates<span>{offset==="" ? "Automatic" : offset==="0" ? "Umm al-Qura" : (Number(offset)>0 ? "+" : "")+offset+" day"+(Math.abs(offset)===1?"":"s")}</span><ChevronRight size={16}/></DialogTrigger>
    <DialogContent className="sf-sheet">
      <DialogTitle>Adjust Hijri dates</DialogTitle>
      <div className="sheet-reader">
        <DialogDescription>Match the local moon sighting for {longDate(date)}. This changes the Hijri date and event estimates throughout Safw on this device.</DialogDescription>
        <div className="mt-4 divide-y">{["", "-2","-1","0","1","2"].map(value => {
          const h = gregorianToHijri(date.getFullYear(),date.getMonth()+1,date.getDate(),value === "" ? null : Number(value),place?.lat,place?.lng,value === "");
          const label = value === "" ? "Automatic" : value === "0" ? "Umm al-Qura" : (Number(value)>0 ? "+" : "")+value+" day"+(Math.abs(value)===1 ? "" : "s");
          return <button key={value} className="flex w-full justify-between gap-2 py-4 text-sm aria-pressed:font-bold aria-pressed:text-primary"
            aria-pressed={offset===value} onClick={() => {change(value);setOpen(false);}}>
            {label}<span>{h.day} {HIJRI_MONTHS[h.month-1]} {h.year}</span>
          </button>;
        })}</div>
      </div>
    </DialogContent>
  </Dialog>;
}

function calendarFile({label,gregorianDate}) {
  const stamp = d => dayKey(d).replaceAll("-","");
  const content = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Safw//Hijri Calendar//EN","BEGIN:VEVENT",
    "UID:"+stamp(gregorianDate)+"-"+label.replace(/\W/g,"")+"@safw.local",
    "DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").split(".")[0]+"Z",
    "DTSTART;VALUE=DATE:"+stamp(gregorianDate),"DTEND;VALUE=DATE:"+stamp(addDays(gregorianDate,1)),
    "SUMMARY:"+label+" (estimated)","DESCRIPTION:Confirm the date with your local community.",
    "BEGIN:VALARM","TRIGGER:-PT6H","ACTION:DISPLAY","DESCRIPTION:"+label,"END:VALARM",
    "END:VEVENT","END:VCALENDAR",""].join("\r\n");
  return "data:text/calendar;charset=utf-8,"+encodeURIComponent(content);
}

function DayBadge({date}) {
  return <span className="event-date">{date.getDate()}<small>{date.toLocaleDateString("en-GB",{month:"short"})}</small></span>;
}

export default function IslamicCalendar() {
  const {place} = usePlace();
  const {today} = useSchedule(place);
  const [offset,setOffset] = useState(() => localStorage.getItem("dg_hijri_offset") || "");
  function adjust(value) {
    if (value === "") localStorage.removeItem("dg_hijri_offset");
    else localStorage.setItem("dg_hijri_offset",value);
    setOffset(value);
  }
  const [params] = useSearchParams();
  const [selected, select] = useState(() => parseCalendarDay(params.get("date")));
  const date = selected || today;
  const month = date.getMonth();
  const year = date.getFullYear();
  const [upcoming,setUpcoming] = useState(false);
  const [events,setEvents] = useState(null);
  const now = today.getTime();
  useEffect(() => {
    if (!upcoming) return;
    let active = true;
    setEvents(null);
    fetchUpcomingEvents(place?.lat, place?.lng, 13, offset === "" ? null : Number(offset), new Date(now))
      .then(list => { if (active) setEvents(list); });
    return () => { active = false; };
  }, [place,now,upcoming,offset]);
  const days = useMemo(() => Array.from({length:new Date(year,month+1,0).getDate()},(_,i) => {
    const day = new Date(year,month,i+1,12);
    const h = gregorianToHijri(year,month+1,i+1,offset === "" ? null : Number(offset),place?.lat,place?.lng);
    return {day,h,holidays:getStrictIslamicEvents(h.month,h.day)};
  }),[year,month,place,offset]);
  const monthLabel = ({h}) => HIJRI_MONTHS[h.month-1]+" "+h.year;
  const months = [...new Set([monthLabel(days[0]),monthLabel(days[days.length-1])])].join(" – ");
  const start = (days[0].day.getDay()+6)%7;
  const cells = Array.from({length:42},(_,i)=>days[i-start] || {day:addDays(days[0].day,i-start),holidays:[]});
  const monthly = days.flatMap(d => d.holidays.map(label => ({label,gregorianDate:d.day,hijriDate:hijriDate(d.day,place)})));
  const shown = upcoming ? events : monthly;
  const openDay = day => {select(addDays(day,0));setUpcoming(false);};

  return <ToolPage className="sf-calendar" title="Islamic Calendar" actions={
    <div className="flex gap-1.5">
      <button className="tool-icon" title="Month" aria-label="Month" aria-pressed={!upcoming} onClick={()=>setUpcoming(false)}><CalendarDays size={17}/></button>
      <button className="tool-icon" title="Upcoming events" aria-label="Upcoming events" aria-pressed={upcoming} onClick={()=>setUpcoming(true)}><List size={18}/></button>
    </div>}>
    {!upcoming && <>
      <div className="cal-month tool-card">
        <button aria-label="Previous month" onClick={()=>select(new Date(year,month-1,1,12))}><ChevronLeft size={18}/></button>
        <div aria-live="polite">
          <h2>{date.toLocaleDateString("en-GB",{month:"long"})}, {year}</h2>
          <p>{months}</p>
        </div>
        <button aria-label="Next month" onClick={()=>select(new Date(year,month+1,1,12))}><ChevronRight size={18}/></button>
      </div>
      <div className="cal-days tool-card">
        {weekdays.map(label=><span key={label}>{label}</span>)}
        {cells.map(({day,h,holidays})=><button key={dayKey(day)} className={!h?"outside":""}
          aria-label={[longDate(day),hijriDate(day,place),...holidays].join(", ")}
          aria-pressed={day.getTime()===date.getTime()} aria-current={day.getTime()===now?"date":undefined}
          onClick={()=>select(day)}>
          {day.getDate()}{h && <small>{h.day}</small>}{holidays.length>0 && <i/>}
        </button>)}
      </div>
      <div className="cal-selection tool-card">
        <div><strong>{hijriDate(date,place)}</strong><p className="sf-hint">{longDate(date)}</p></div>
        <div className="flex items-center gap-3">
          {date.getTime()!==now && <button onClick={()=>select(null)}>Today</button>}
          <Link to={"/more/date-converter?date="+dayKey(date)}><ArrowRightLeft size={15}/>Convert</Link>
        </div>
      </div>
      {days[date.getDate()-1].holidays.includes(LAST_NIGHTS) && <aside className="tool-note mt-3" data-source="bukhari-corpus">
        <p>From sunset, seek Laylat al-Qadr in the last ten nights of Ramadan, especially the odd nights. Its exact date is unknown. <a href="https://sunnah.com/bukhari:2017" target="_blank" rel="noreferrer">Sahih al-Bukhari 2017 · Aisha</a> and <a href="https://sunnah.com/bukhari:2027" target="_blank" rel="noreferrer">2027 · Abu Sa’id al-Khudri</a></p>
      </aside>}
      {monthly.length>0 && <h2 className="mt-6 font-semibold">This month</h2>}
    </>}
    <section className={upcoming ? "event-list" : ""}>
      {upcoming && <button className="event-row current-day" onClick={() => openDay(today)}>
        <DayBadge date={today}/><span><strong>{hijriDate(today,place)}</strong><small>Today</small></span>
      </button>}
      {!shown ? <p role="status">Loading events…</p> : shown.length === 0 ? upcoming && <p className="text-sm">No upcoming events listed.</p> :
        shown.map(event => <div className="event-row" key={event.label+dayKey(event.gregorianDate)}>
          <button className="flex flex-1 items-center gap-4 text-left" onClick={() => openDay(event.gregorianDate)}>
            <DayBadge date={event.gregorianDate}/>
            <span><strong>{event.label}</strong>
              <span className="block text-sm text-muted-foreground">{event.hijriDate}</span>
              {upcoming && <small>{event.daysUntil===0 ? "Today" : event.daysUntil===1 ? "Tomorrow" : event.daysUntil+" days left"}</small>}
            </span>
          </button>
          {upcoming && <a className="dg-round shrink-0" href={calendarFile(event)} download={event.label+".ics"} aria-label={"Download calendar reminder for "+event.label} title="Download calendar reminder"><Bell size={19}/></a>}
        </div>)}
    </section>
    {upcoming && <p className="mt-4 text-xs text-muted-foreground">Tap a bell to download a reminder, then import it into your calendar.</p>}
    <p className="sf-hint my-4">{!upcoming && "Smaller numbers show Hijri dates. "}Dates may vary with local moon sightings.</p>
    <div className="cal-options tool-card">
      <DateAdjustment date={upcoming ? today : date} place={place} offset={offset} change={adjust}/>
    </div>
  </ToolPage>;
}
