import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Link } from "react-router-dom";
import { ChevronRight, MapPin, Info, Sunrise, Sunset, MoonStar } from "lucide-react";
import { localTime } from "@/lib/prayerSchedule";

export function PrayerCard({schedule, choose, detail = false}) {
  const {times, current, next, sky} = schedule;
  const [now, setNow] = useState(Date.now);
  const end = next?.ms;
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [end]);
  const art = <img src={"/art/" + sky + ".svg"} alt=""/>;
  const style = "prayer-card " + sky;
  if (!times) return <button className={style} onClick={choose}>
    {art}<strong className="text-xl">Prayer times</strong>
    <span className="mt-1 max-w-[66%] text-sm">Choose a city to see today’s prayers and countdown.</span>
    <span className="mt-auto flex items-center gap-1 pt-4 text-sm font-semibold"><MapPin size={16}/> Set location <ChevronRight size={15}/></span>
  </button>;
  const seconds = Math.max(0, Math.ceil((next?.ms - now)/1000));
  const remaining = [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n => String(n).padStart(2,"0")).join(":");
  const progress = next ? Math.min(100, Math.max(0,100*(now-current.ms)/(next.ms-current.ms))) : 0;
  const content = <>{art}{next ? <>
    <div className="prayer-line">
      <span>{current.time}</span><div><i style={{width:progress+"%"}}/></div><span>{next.time}</span>
    </div>
    <div className="flex items-baseline justify-between"><strong>{current.name}</strong><span>{next.name}</span></div>
    <time aria-label={"Time until " + next.name} className="mt-auto font-mono font-bold">{remaining}</time>
  </> : <span className="w-2/3">Some times are unavailable for this location and date.</span>}</>;
  return detail ? <div className={style}>{content}</div> : <Link className={style} to="/prayer-times" aria-label={next ? "View prayer times, "+current.name+" "+current.time+", "+next.name+" "+next.time : "View prayer times"}>{content}</Link>;
}

function ForbiddenGuide() {
  return <Dialog>
    <DialogTrigger className="dg-round" aria-label="About forbidden prayer times"><Info size={19}/></DialogTrigger>
    <DialogContent className="sf-sheet">
      <DialogTitle>Forbidden Time</DialogTitle>
      <article className="sheet-reader">
        <DialogDescription>These are estimated windows around three solar events. The minutes are timetable buffers and can vary with local conditions.</DialogDescription>
        <h3>The time of sunrise</h3>
        <p>The first period begins when the sun starts appearing on the horizon and lasts until it has risen clearly. Safw shows the first 15 minutes after calculated sunrise.</p>
        <h3>The time of Zawaal</h3>
        <p>At local solar noon the sun reaches its highest point and shadows are shortest. The restriction ends once the sun passes that point. The timetable marks the five minutes leading up to calculated solar noon.</p>
        <h3>The time of sunset</h3>
        <p>The final period covers the sun’s descent toward setting until it disappears. Safw shows a 15-minute buffer ending at sunset.</p>
        <h3>What the narrations describe</h3>
        <p>Uqbah ibn Amir reported the three periods above. <a href="https://sunnah.com/muslim:831" target="_blank" rel="noreferrer">Sahih Muslim 831</a></p>
        <p>Abu Sa’id al-Khudri also reported restrictions after Fajr until sunrise and after Asr until sunset. These longer periods are separate from the three windows shown here. <a href="https://sunnah.com/bukhari:586" target="_blank" rel="noreferrer">Sahih al-Bukhari 586</a></p>
        <p>Abu Hurayrah reported that catching one rak‘ah of Fajr before sunrise or Asr before sunset counts as catching that prayer. <a href="https://sunnah.com/bukhari:579" target="_blank" rel="noreferrer">Sahih al-Bukhari 579</a></p>
        <p>For a missed prayer, a specific exception or guidance in your school, consult a qualified scholar.</p>
      </article>
    </DialogContent>
  </Dialog>;
}

export function PrayerExtras({schedule,place,children,home = false}) {
  const {times,third} = schedule;
  const format = ms => localTime(ms,place);
  const extras = [["Suhur End",times?.fajr.time,Sunrise],["Iftar",times?.maghrib.time,Sunset],[home ? "Tahajjud" : "Qiyam",format(third),MoonStar]];
  const windows = [["Sunrise",times?.sunrise.ms,0,15],["Noon",times?.dhuhr.ms,-5,0],["Sunset",times?.sunset.ms,-15,0]];
  return <>
    {times && home && <div className="quick-trio">{extras.map(([name,time,Icon]) =>
      <div className="cream" key={name}><Icon size={21} strokeWidth={1.6}/>{name}<b>{time}</b></div>)}</div>}
    {times && !home && (
      <section className="forbidden schedule-windows supplementary-times">
        <h2>Additional times</h2>
        <dl>{extras.map(([name,time]) => (
          <div className="window-row" key={name}><dt>{name}</dt><dd>{time}</dd></div>
        ))}</dl>
      </section>
    )}
    {children}
    <section className={home ? "forbidden cream" : "forbidden schedule-windows"}>
      <div className="window-heading"><h2>Forbidden Salah Times</h2><ForbiddenGuide/></div>
      {times ? <dl>{windows.map(([name,ms,start,end]) => <div key={name} className="window-row">
        <dt>{home && <img alt="" width="32" height="32" src={"/art/window-"+name.toLowerCase()+".svg"}/>}{name}</dt>
        <dd>{ms != null ? <>{format(ms+start*60000)}<span>–</span>{format(ms+end*60000)}</> : "—"}</dd>
      </div>)}</dl> : <p>Set your city to see the three windows.</p>}
      <small>Estimated windows · Check local guidance</small>
    </section>
  </>;
}
