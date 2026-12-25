import { scheduleAt, scheduleFor, dayAt, events, lastThirdStart } from "./prayerSchedule";
import { calculateQibla } from "./qibla";
import { juzData } from "./juz";

const city = {lat:12.9716, lng:77.5946, timezone:"Asia/Kolkata"};
const times = scheduleFor(new Date(2026,11,22,12),city);

test("all six scenes change on the corresponding prayer boundary", () => {
  const scenes = ["dawn","morning","noon","afternoon","dusk","night"];
  events.forEach((key,i) => {
    const instant = times[key].ms;
    expect(scheduleAt(instant - 1,city).next.ms).toBe(instant);
    const snapshot = scheduleAt(instant,city);
    expect(snapshot.sky).toBe(scenes[i]);
    expect(snapshot.current.icon).toBe(key);
    expect(snapshot.next.icon).toBe(events[i+1] ?? "qiyam");
  });
});

test("Isha counts down to Qiyam through midnight, then Qiyam counts down to Fajr", () => {
  const before = scheduleAt(Date.parse("2026-12-22T23:59:59+05:30"),city);
  const midnight = scheduleAt(Date.parse("2026-12-23T00:00:00+05:30"),city);
  const fajr = scheduleFor(new Date(2026,11,23,12),city).fajr;
  expect(before.current).toEqual(times.isha);
  expect(before.next).toMatchObject({name:"Qiyam",ms:before.third});
  expect(midnight.current).toEqual(before.current);
  expect(midnight.next).toEqual(before.next);
  expect(scheduleAt(before.third-1,city).current.name).toBe("Isha");
  const qiyam = scheduleAt(before.third,city);
  expect(qiyam.sky).toBe("night");
  expect(qiyam.current).toEqual(before.next);
  expect(qiyam.next).toEqual(fajr);
  expect(scheduleAt(fajr.ms-1,city).current.name).toBe("Qiyam");
  expect(scheduleAt(fajr.ms,city).current).toEqual(fajr);
});

test("the Qiyam marker uses elapsed time through daylight saving and skips missing times", () => {
  const sunset = Date.parse("2026-03-07T18:00:00-05:00");
  const dawn = Date.parse("2026-03-08T07:00:00-04:00");
  expect(lastThirdStart(sunset,dawn)).toBe(Date.parse("2026-03-08T03:00:00-04:00"));
  expect(lastThirdStart(null,dawn)).toBeNull();
  expect(lastThirdStart(sunset,null)).toBeNull();
});

test("location determines the date and seasonal time zone offset", () => {
  const ny = {lat:40.7,lng:-74,timezone:"America/New_York"};
  const instant = Date.parse("2026-03-08T02:00:00Z");
  expect(dayAt(instant,city).getDate()).toBe(8);
  expect(dayAt(instant,ny).getDate()).toBe(7);
  const saturday = scheduleFor(new Date(2026,2,7),ny);
  const sunday = scheduleFor(new Date(2026,2,8),ny);
  expect((sunday.dhuhr.ms - saturday.dhuhr.ms)/3600000).toBeCloseTo(24,1);
  expect(saturday.dhuhr.time).toMatch(/^12:/);
  expect(sunday.dhuhr.time).toMatch(/^01:/);
});

test("a missing polar sunrise stays unavailable", () => {
  const polar = scheduleFor(new Date(2026,5,21),{lat:78.22,lng:15.64,timezone:"Europe/Oslo"});
  expect(polar.sunrise.ms).toBeNull();
  expect(polar.sunrise.time).toBe("—");
});

test("Qibla and school selection use the same coordinates", () => {
  expect(calculateQibla(city.lat,city.lng)).toBeCloseTo(288.5,1);
  const hanafi = scheduleFor(new Date(2026,11,22),city,"karachi","hanafi");
  expect(hanafi.asr.ms).toBeGreaterThan(times.asr.ms);
});

test("30 juz span all 114 surahs with correct partial-surah starts", () => {
  expect(juzData).toHaveLength(30);
  expect([...new Set(juzData.flatMap(j => j.surahs))]).toEqual(Array.from({length:114},(_,i) => i+1));
  expect(juzData[10]).toMatchObject({ayah:93,surahs:[9,10,11]});
  expect(juzData[28].surahs).toEqual([67,68,69,70,71,72,73,74,75,76,77]);
});
