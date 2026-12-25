import { PRESETS } from "./dhikr";
import names from "./namesData";
import { nameNotes } from "./nameNotes";
import { getAutoRegionOffset, fetchUpcomingEvents, gregorianToHijri } from "./hijriDate";
import { scheduleFor } from "./prayerSchedule";
import { directionDelta } from "./useCompass";
import { CALC_METHODS } from "./prayerTimes";

const makkah = {lat:21.42,lng:39.83,timezone:"Asia/Riyadh"};
afterEach(()=>localStorage.clear());

test("every Name has its own offline detail and related ayah",()=>{
  expect(names).toHaveLength(99);
  expect(new Set(Object.values(nameNotes)).size).toBe(99);
  names.forEach((item,i)=>{
    expect(item.num).toBe(i+1);
    expect(nameNotes[item.num].length).toBeGreaterThan(80);
    expect(item.quran[0].ref).toMatch(/\d+:\d+$/);
  });
});

test("dhikr choices have references, meanings and count targets",()=>{
  expect(PRESETS).toHaveLength(29);
  PRESETS.forEach(p=>{
    expect(p.arabic).toMatch(/[\u0621-\u064A]/);
    expect(p.meaning.length).toBeGreaterThan(10);
    expect(p.target).toBeGreaterThan(0);
    if (p.source==="quran-uthmani") expect(p.ref).toMatch(/^\d+:\d+$/);
    else {
      expect(["muslim-corpus","bukhari-corpus"]).toContain(p.source);
      expect(p.narrator.length).toBeGreaterThan(2);
    }
  });
});

test("an adjustment changes the events and can return to regional dates",async()=>{
  const date = new Date(2026,11,22);
  const events = offset => fetchUpcomingEvents(21.42,39.83,13,offset,date);
  const normal = await events(0);
  const plus = await events(1);
  expect(normal[0].daysUntil-plus[0].daysUntil).toBe(1);
  localStorage.setItem("dg_hijri_offset","2");
  expect(getAutoRegionOffset(21.42,39.83)).toBe(2);
  expect(gregorianToHijri(2026,12,22,null,21.42,39.83,true).offset).toBe(0);
});

test("calculation methods distinguish sunset, Maghrib and Ramadan Isha",()=>{
  const regular = new Date(2026,11,22);
  for (const method of CALC_METHODS) {
    const day = scheduleFor(regular,makkah,method.id);
    expect(day.fajr.ms).toBeLessThan(day.sunrise.ms);
    expect(day.isha.ms).toBeGreaterThan(day.maghrib.ms);
  }
  const jafari = scheduleFor(regular,makkah,"jafri");
  expect(jafari.sunset.ms).toBeLessThan(jafari.maghrib.ms);
  for (const [date,minutes] of [[regular,90],[new Date(2026,2,4),120]]) {
    const day = scheduleFor(date,makkah,"umm_al_qura");
    expect(day.isha.ms-day.maghrib.ms).toBe(minutes*60000);
  }
});

test("Qibla always takes the shortest turn across north",()=>{
  expect(directionDelta(6,350)).toBe(16);
  expect(directionDelta(350,726)).toBe(-16);
});
