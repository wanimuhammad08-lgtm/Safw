import { fetchUpcomingEvents, LAST_NIGHTS } from "./hijriDate";
import { hizbRanges } from "./hizbRanges";
import { juzData } from "./juz";
import { convertDay, parseCalendarDay } from "./dateConversion";

test("two Hizb per Juz, from Al-Fatihah through An-Nas",()=>{
  expect(hizbRanges).toHaveLength(60);
  expect(hizbRanges[1]).toEqual([2,75,"2:141"]);
  expect(hizbRanges[59][2]).toBe("114:6");
  juzData.forEach(({surahs,ayah},i)=>expect(hizbRanges[2*i].slice(0,2)).toEqual([surahs[0],ayah]));
});

test.each([-2,-1,0,1,2])("Hijri round trip with adjustment %i",offset=>{
  for (const key of ["2024-02-29","2025-06-01","2026-12-31","2027-01-01","2028-11-15"]) {
    const date = parseCalendarDay(key);
    const {h} = convertDay({year:date.getFullYear(),month:date.getMonth()+1,day:date.getDate()},false,offset);
    expect(convertDay(h,true,offset)?.date).toEqual(date);
  }
});

test("the last ten nights reminder follows the adjusted Ramadan start",async()=>{
  for (const offset of [-1,0,1]) {
    const events = await fetchUpcomingEvents(null,null,3,offset,new Date(2027,0,1));
    const start = events.find(e=>e.hijriMonth===9 && e.hijriDay===1);
    const reminder = events.find(e=>e.label===LAST_NIGHTS);
    expect(reminder.hijriDay).toBe(20);
    expect(reminder.daysUntil-start.daysUntil).toBe(19);
  }
});

test("invalid dates never roll into another month",()=>{
  expect(parseCalendarDay("2026-02-29")).toBeNull();
  expect(convertDay({year:2026,month:2,day:29},false,0)).toBeNull();
  expect(convertDay({year:1448,month:1,day:31},true,0)).toBeNull();
  expect(convertDay({year:1448,month:1,day:""},true,0)).toBeNull();
});
