import { calculatePrayerTimes } from "./prayerTimes";
import { gregorianToHijri, formatHijriDate } from "./hijriDate";

export const events = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
const skies = ["dawn", "morning", "noon", "afternoon", "dusk", "night"];

export function dayKey(date) {
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n => String(n).padStart(2,"0")).join("-");
}

export function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

function parts(ms, place) {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone: place?.timezone, year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", hourCycle: "h23"
  });
  return Object.fromEntries(format.formatToParts(ms).map(p => [p.type, Number(p.value)]));
}

export function dayAt(ms, place) {
  const {year, month, day} = parts(ms, place);
  return new Date(year, month - 1, day, 12);
}

export function hijriDate(date, place) {
  return formatHijriDate(gregorianToHijri(date.getFullYear(), date.getMonth()+1, date.getDate(), null, place?.lat, place?.lng));
}

export function localTime(ms, place) {
  if (!Number.isFinite(ms)) return "—";
  return new Date(ms).toLocaleTimeString("en-US", {timeZone: place?.timezone, hour: "2-digit", minute: "2-digit"});
}

export function scheduleFor(date, place, method, school) {
  const noon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const {year, month, day, hour, minute} = parts(noon, place);
  const offset = (Date.UTC(year, month-1, day, hour, minute) - noon) / 3600000;
  const times = calculatePrayerTimes(date, place.lat, place.lng, offset, method, school);
  // The clock offset at dawn can differ from the offset at solar noon on DST changes.
  for (const key of events) times[key].time = localTime(times[key].ms, place);
  return times;
}

// The card uses the last third as its Qiyam reminder. Anchor to both real
// solar events, including nights when the clock changes or the date rolls over.
export function lastThirdStart(sunset, fajr) {
  if (!Number.isFinite(sunset) || !Number.isFinite(fajr) || fajr <= sunset) return null;
  return Math.round((fajr - (fajr - sunset) / 3) / 60000) * 60000;
}

function nightMarker(evening, morning, place) {
  const ms = lastThirdStart(evening.sunset.ms, morning.fajr.ms);
  if (ms === null || evening.isha.ms == null || ms <= evening.isha.ms || ms >= morning.fajr.ms) return [];
  return [{name:"Qiyam", icon:"qiyam", ms, time:localTime(ms,place)}];
}

export function scheduleAt(now, place, method, school) {
  const today = dayAt(now, place);
  const hour = parts(now, place).hour;
  const fallback = skies[[6,12,15,18,20,24].findIndex(limit => hour < limit)];
  if (!place) return { today, sky: fallback };
  const [yesterday, times, tomorrow] = [-1,0,1].map(n => scheduleFor(addDays(today,n), place, method, school));
  // Keep the five-prayer timeline separate from the overnight countdown.
  const sequence = [
    yesterday.isha, ...nightMarker(yesterday,times,place),
    ...events.map(key => times[key]),
    ...nightMarker(times,tomorrow,place), tomorrow.fajr
  ];
  const index = sequence.findIndex(t => t.ms > now);
  const current = sequence[index-1];
  const next = sequence[index];
  const valid = current?.ms != null && next?.ms != null;
  const [sunset,fajr] = now < times.fajr.ms ? [yesterday.sunset.ms, times.fajr.ms] : [times.sunset.ms, tomorrow.fajr.ms];
  const third = lastThirdStart(sunset, fajr);
  const sky = valid ? skies[events.indexOf(current.icon)] ?? "night" : fallback;
  return {today, times, third, sky, current: valid ? current : null, next: valid ? next : null};
}
