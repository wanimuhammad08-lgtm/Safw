import { useAuth } from "@/context/AuthContext";
import PracticeLinks from "../components/quran/PracticeLinks";
import ReadingActivity from "@/components/quran/ReadingActivity";
import {useStudy} from "@/components/quran/useStudy";
import { latestReading } from "@/components/quran/readingLog";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowRight, BookOpen, ChevronRight, Moon, Sunrise, Sun } from "lucide-react";
import { duas } from "@/lib/api";
import { events, hijriDate } from "@/lib/prayerSchedule";
import { QiblaPreview } from "@/components/QiblaPreview";
import { PrayerCard, PrayerExtras } from "@/components/PrayerCard";
import { usePlace, useSchedule } from "@/components/PrayerLocation";

function JourneyResume({owner}){
  const {data}=useStudy(owner);
  const remaining=Object.values(data.journey).filter(row=>!row.deleted && row.state==="pending").length;
  return remaining?<Link className="dg-textlink inline-flex py-2" to="/quran/learn?tab=topics&list=1">
    <BookOpen size={16}/> Resume Quran journey · {remaining} remaining <ChevronRight size={15}/>
  </Link>:null;
}

const DAILY_VERSES = [
  { text: "Indeed, this is a reminder, so whoever wills may take to his Lord a way.", ref: "Quran 73:19", link: "/quran/73#ayah=19" },
  { text: "And whoever relies upon Allah – then He is sufficient for him.", ref: "Quran 65:3", link: "/quran/65#ayah=3" },
  { text: "So remember Me; I will remember you. And be grateful to Me and do not deny Me.", ref: "Quran 2:152", link: "/quran/2#ayah=152" },
  { text: "Verily, with hardship comes ease.", ref: "Quran 94:6", link: "/quran/94#ayah=6" },
  { text: "And He found you lost and guided you.", ref: "Quran 93:7", link: "/quran/93#ayah=7" },
  { text: "Allah does not burden a soul beyond that it can bear.", ref: "Quran 2:286", link: "/quran/2#ayah=286" },
  { text: "And when My servants ask you concerning Me – indeed I am near.", ref: "Quran 2:186", link: "/quran/2#ayah=186" },
];

// IDs from the existing Hisnul Muslim catalog. Use the same records as the reader.
const DAILY_DUA_IDS = [1, 37, 46, 48, 61, 73, 104];

function useDailyDua(day) {
  const [dua, setDua] = useState(null);
  useEffect(() => {
    let active = true;
    const id = DAILY_DUA_IDS[day % DAILY_DUA_IDS.length];
    setDua(null);
    duas.detail(id).then(record => {
      if (active && record?.topic_id && record.translation && record.reference && record.grade) {
        setDua({ text: record.translation.trim(), ref: record.reference + " · " + record.grade,
          link: "/duas/topic/" + record.topic_id + "#dua-" + id });
      }
    }).catch(() => {}); // Keep the reader available even if the daily record is offline.
    return () => { active = false; };
  }, [day]);
  return dua;
}

const tools = [
  ["Ask AI","ask","/ask"],["Quran","quran","/quran"],["Hadith","hadith","/hadith"],
  ["Mosques","mosque","https://www.google.com/maps/search/?api=1&query=mosques+near+me"],
  ["Tasbih","tasbih","/more/tasbih"],["99 Names","names","/more/names-of-allah"]
];

function Reminder({sky,friday}) {
  let title = "morning adhkar";
  let topic = "words_of_remembrance_for_morning_and_evening";
  let Icon = Sunrise;
  if (sky === "night") {
    title = "duas before sleeping";
    topic = "what_to_say_before_sleeping";
    Icon = Moon;
  } else if (sky === "noon") {
    title = friday ? "blessings on the Prophet ﷺ" : "dhikr after prayer";
    topic = friday ? "how_to_recite_blessings_on_the_prophet_after_the_tashahhud" : "what_to_say_after_completing_the_prayer";
    Icon = Sun;
  } else if (sky === "dusk" || sky === "afternoon") {
    title = "evening adhkar";
    Icon = Moon;
  }
  return <Link className="cream daily" to={"/duas/topic/"+topic}>
    <Icon size={23} strokeWidth={1.6}/>
    <span>Take a moment for <strong>{title}.</strong></span>
    <small>Read the supplications <ArrowRight size={14}/></small>
  </Link>;
}

export default function Home() {
  const slot = useOutletContext();
  const {place,picker,dialog,choose} = usePlace();
  const schedule = useSchedule(place);
  const {today,times,current,sky} = schedule;
  const activePrayer = {sunrise:"fajr",qiyam:"isha"}[current?.icon] || current?.icon;
  const owner=useAuth().user?.id;
  const [last,setLast]=useState(()=>latestReading(owner));
  useEffect(()=>{
    const refresh=()=>setLast(latestReading(owner));
    window.addEventListener("safw:activity",refresh);
    return ()=>window.removeEventListener("safw:activity",refresh);
  },[owner]);
  const verse = DAILY_VERSES[today.getDate() % DAILY_VERSES.length];
  const dua = useDailyDua(today.getDate());


  return <div className="sf-home">
    {dialog}
    {slot && createPortal(picker,slot)}
    <div>
      <div className="greeting">
        <h1 lang="ar" dir="rtl" className="font-naskh">السلام عليكم</h1>
        <span>{hijriDate(today,place)}</span>
        <div className={slot ? "hidden lg:block" : ""}>{picker}</div>
      </div>
      <PrayerCard schedule={schedule} choose={choose}/>
      <Reminder sky={sky} friday={today.getDay()===5}/>
      {last?.number && <Link className="dg-textlink mt-3 inline-flex py-2" to={"/quran/"+last.number+"#ayah="+(last.ayah || 1)}>
        <BookOpen size={16}/> Continue {last.englishName || "reading"} · Ayah {last.ayah || 1}<ChevronRight size={15}/>
      </Link>}
      <ReadingActivity key={owner || "guest"} owner={owner}/>
      <JourneyResume owner={owner} key={"journey-"+(owner||"guest")}/>
      <section className="sf-section">
        <div className="sf-title"><h2>Explore</h2><Link to="/more">All tools <ChevronRight size={14}/></Link></div>
        <div className="explore">
          {tools.map(([name,art,path]) => {
            const content = <>{name}<img alt="" src={"/art/"+art+".svg"}/></>;
            return path.startsWith("https") ?
              <a className="cream" key={name} href={path} target="_blank" rel="noreferrer">{content}</a> :
              <Link className="cream" key={name} to={path}>{content}</Link>;
          })}
        </div>
      </section>
      <section className="sf-section">
        <div className="sf-title"><h2>Quran practice</h2></div>
        <PracticeLinks/>
      </section>
    </div>
    <div>
      <section className="sf-section">
        <div className="sf-title"><h2>Quick Access</h2></div>
        {times ? <Link className="cream prayer-track" to="/prayer-times">
          {events.filter(key => key !== "sunrise").map(key => <div key={key} data-ahead={times[key].ms > current?.ms} aria-current={key === activePrayer}>
            <i/>{times[key].name}<strong aria-label={times[key].time}>{times[key].time.split(" ")[0]}</strong></div>)}
        </Link> : <button className="cream w-full p-4 text-left text-sm" onClick={choose}>Choose a city for today’s prayer times →</button>}
        <PrayerExtras schedule={schedule} place={place} home>
          <QiblaPreview place={place} choose={choose}/>
        </PrayerExtras>
      </section>
      <section className="sf-section">
        <div className="sf-title"><h2>Timeline</h2></div>
        {[verse,dua].map((item,i) => item && <Link className="reflection" key={item.link} to={item.link}>
          <strong>{i ? "Daily dua" : "Verse of the day"}</strong>
          <p className="line-clamp-3">{item.text}</p>
          <small>{item.ref} <ArrowRight size={14}/></small>
        </Link>)}
      </section>
    </div>
  </div>;
}
