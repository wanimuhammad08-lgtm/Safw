import { dayKey, scheduleFor } from "./prayerSchedule";
import { gregorianToHijri, HIJRI_MONTHS, getStrictIslamicEvents } from "./hijriDate";

export const prayerColumns = ["Fajr","Sunrise","Dhuhr","Asr","Maghrib","Isha"];

export function timetable(year,month,place,method,school) {
  const clock = new Intl.DateTimeFormat("en-GB",{timeZone:place.timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  return Array.from({length:new Date(year,month,0).getDate()},(_,i)=>{
    const date=new Date(year,month-1,i+1,12);
    const h=gregorianToHijri(year,month,i+1,null,place.lat,place.lng);
    const schedule=scheduleFor(date,place,method,school);
    return {day:i+1,key:dayKey(date),weekday:date.toLocaleDateString("en",{weekday:"short"}),
      hijri:h.day,month:HIJRI_MONTHS[h.month-1]+" "+h.year,events:getStrictIslamicEvents(h.month,h.day),
      times:prayerColumns.map(name=>{
        const ms=schedule[name.toLowerCase()].ms;
        return Number.isFinite(ms)?clock.format(ms):"—";
      })};
  });
}

export function timetableImage({title,city,range,rows,method,school,today},night) {
  // Render independently of screen dimensions, scrolling and browser zoom.
  const canvas=document.createElement("canvas");
  canvas.width=1600;canvas.height=2262;
  const ctx=canvas.getContext("2d");
  const paper=night?"#122e2b":"#fffefa", ink=night?"#fff9ef":"#133932", tint=night?"#193b36":"#f0f6f2";
  const green=night?"#b9e2d4":"#075449";
  const rect=(color,y,h)=>{ctx.fillStyle=color;ctx.fillRect(0,y,1600,h);};
  const text=(value,x,y,size,color,align="center",weight=500,max=1400)=>{
    ctx.fillStyle=color;ctx.font=weight+" "+size+"px 'DM Sans',sans-serif";ctx.textAlign=align;ctx.fillText(value,x,y,max);
  };
  rect(paper,0,2262);
  rect("#073e37",0,230);
  text("Safw   /   Prayer times",60,66,36,"#ffde9f","left",600);
  text(title,60,160,68,"#ffffff","left",700,770);
  text(city,1540,82,42,"#ffffff","right",600,670);
  text(range,1540,152,32,"#e8f2ee","right",500,680);
  const xs=[115,290,479,667,855,1043,1231,1419];
  rect(tint,230,76);
  ["Date","Hijri",...prayerColumns].forEach((label,i)=>text(label,xs[i],280,31,green,"center",700));
  rows.forEach((r,i)=>{
    const y=306+i*56, active=r.key===today;
    if(i%2 || active) rect(active?"#f5e1b6":tint,y,56);
    [r.weekday+" "+r.day,String(r.hijri),...r.times].forEach((v,j)=>text(v,xs[j],y+39,30,active?"#073e37":ink,"center",active?700:500));
  });
  text("Local time · 24 hours",60,2110,32,green,"left",600);
  text(method,60,2160,30,ink,"left",500);
  text("Asr · "+school,60,2206,30,ink,"left",500);
  text("Safw",1535,2206,48,green,"right",700);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("No image")),"image/png"));
}
