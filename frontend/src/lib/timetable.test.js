import { timetable } from "./timetable";
import { scheduleAt, events, dayKey, hijriDate } from "./prayerSchedule";

const city={lat:12.9716,lng:77.5946,timezone:"Asia/Kolkata"};
const clock=new Intl.DateTimeFormat("en-GB",{timeZone:city.timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"});

test("Bengaluru matches AlAdhan timings on 23 Dec 2026 (method 1, school 0)",()=>{
  const rows=timetable(2026,12,city,"karachi","shafi");
  expect(rows[22].times).toEqual(["05:22","06:38","12:19","15:34","18:00","19:16"]);
});

test.each([[2026,12,31],[2027,1,31],[2027,2,28],[2028,2,29],[2028,3,31]])(
  "timetable matches the live schedule for %i-%i (%i days)",(year,month,length)=>{
    const rows=timetable(year,month,city,"mwl","hanafi");
    expect(rows).toHaveLength(length);
    for(const row of rows){
      const live=scheduleAt(Date.parse(row.key+"T00:00:00+05:30"),city,"mwl","hanafi");
      expect(row.key).toBe(dayKey(live.today));
      expect(row.hijri+" "+row.month+" AH").toBe(hijriDate(live.today,city));
      expect(row.times).toEqual(events.map(k=>clock.format(live.times[k].ms)));
      expect(row.times).toEqual([...row.times].sort());
    }
  }
);

test.each(["2027-01-01","2028-02-29","2028-03-01"])("local midnight rolls dates and preserves the night countdown at %s",key=>{
  const midnight=Date.parse(key+"T00:00:00+05:30");
  const before=scheduleAt(midnight-1,city);
  const after=scheduleAt(midnight,city);
  expect(dayKey(before.today)).not.toBe(key);
  expect(dayKey(after.today)).toBe(key);
  expect(before.next).toEqual(after.next);
  expect(hijriDate(before.today,city)).not.toBe(hijriDate(after.today,city));
});
