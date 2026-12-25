import { gregorianToHijri, hijriToGregorian } from "./hijriDate";

export function parseCalendarDay(key) {
  if (!/^\d{3,4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y,m,d] = key.split("-").map(Number);
  const value = new Date(y,m-1,d,12);
  return y>=623 && value.getFullYear()===y && value.getMonth()===m-1 && value.getDate()===d ? value : null;
}

export function convertDay({year, month, day}, fromHijri, offset) {
  if (![year,month,day].every(Number.isInteger) || year<1 || year>9999 || month<1 || month>12 || day<1 || day>31) return null;
  if (!fromHijri) {
    const date = new Date(year,month-1,day,12);
    if (year<623 || date.getDate()!==day) return null;
    return {date,h:gregorianToHijri(year,month,day,offset)};
  }
  // The arithmetic estimate may disagree with the calendar's Umm al-Qura dates.
  // Only accept a day that converts back to the exact requested Hijri date.
  const base = hijriToGregorian(year,month,day,offset);
  for (let delta=-5;delta<=5;delta++) {
    const date = new Date(base.year,base.month-1,base.day+delta,12);
    if (date.getFullYear()<623 || date.getFullYear()>9999) continue;
    const h = gregorianToHijri(date.getFullYear(),date.getMonth()+1,date.getDate(),offset);
    if (h.year===year && h.month===month && h.day===day) return {date,h};
  }
  return null;
}
