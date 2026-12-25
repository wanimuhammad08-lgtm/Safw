// Centralized Hijri Date Utilities
// Uses regional moon sighting auto-resolution + Aladhan API
// Falls back to browser Intl.DateTimeFormat with regional adjustments

export const HIJRI_MONTHS = [
  "Muharram", "Safar", "Rabi ul-Awwal", "Rabi ul-Thani",
  "Jumada al-Ula", "Jumada al-Thani", "Rajab", "Sha'ban",
  "Ramadan", "Shawwal", "Dhul-Qadah", "Dhul-Hijjah",
];

// In-memory cache to avoid redundant API calls
const cache = {};
// One timeline converts about 400 dates using the same calendar and options.
let hijriFormatter;

function cacheKey(prefix, ...args) {
  return `${prefix}:${args.join(":")}`;
}

// ─── Regional Moon Sighting Registry & Auto-Detection ────────────────────────

export const SOUTH_ASIA_COUNTRIES = new Set(["PK", "IN", "BD", "AF", "NP", "LK"]);

const SOUTH_ASIA_TIMEZONES = [
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Calcutta",
  "Asia/Dhaka",
  "Asia/Kabul",
  "Asia/Kathmandu",
  "Asia/Colombo",
  "Asia/Thimphu",
];

/**
 * Automatically determine the moon sighting day offset (-1, 0, +1)
 * based on user preference, coordinates, reverse-geocoded country, or browser timezone.
 */
export function getAutoRegionOffset(lat = null, lng = null, ignoreManual = false) {
  try {
    const hasStorage = typeof localStorage !== "undefined";

    // 1. Manual user override in settings
    if (hasStorage) {
      const manual = localStorage.getItem("dg_hijri_offset");
      if (!ignoreManual && manual !== null && manual !== "") {
        const parsed = parseInt(manual, 10);
        if (!isNaN(parsed)) return parsed;
      }
    }

    // 2. Explicit coordinates or saved location
    let checkLat = lat;
    let checkLng = lng;
    if ((checkLat === null || checkLng === null) && hasStorage) {
      try {
        const savedLoc = localStorage.getItem("dg_location");
        if (savedLoc) {
          const parsedLoc = JSON.parse(savedLoc);
          if (parsedLoc && typeof parsedLoc.lat === "number") {
            checkLat = parsedLoc.lat;
            checkLng = parsedLoc.lng;
          }
        }
      } catch { /* Ignore invalid stored coordinates. */ }
    }

    if (checkLat !== null && checkLng !== null && !isNaN(checkLat) && !isNaN(checkLng)) {
      // South Asia geographic bounds: 5°N to 39°N, 60°E to 98°E
      if (checkLat >= 5 && checkLat <= 39 && checkLng >= 60 && checkLng <= 98) {
        return -1;
      }
    }

    // 3. Saved country code from geolocation reverse geocoding
    if (hasStorage) {
      const country = (localStorage.getItem("dg_country_code") || "").toUpperCase();
      if (SOUTH_ASIA_COUNTRIES.has(country)) {
        return -1;
      }
    }

    if (checkLat != null && checkLng != null) return 0;

    // 4. Auto-detect from system/browser timezone
    if (typeof Intl !== "undefined") {
      const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || "").toLowerCase();
      if (SOUTH_ASIA_TIMEZONES.some(zone => zone.toLowerCase() === tz)) {
        return -1;
      }
    }

    // 5. Auto-detect from UTC timezone minute offset
    const tzOffsetMin = new Date().getTimezoneOffset();
    if ([-330, -300, -345, -360, -270].includes(tzOffsetMin)) {
      return -1;
    }
  } catch {
    // Ignore storage/Intl errors in restricted environments
  }

  return 0;
}

/**
 * Get human-readable description of current regional calculation method.
 */
export function getRegionMethodInfo(lat = null, lng = null) {
  const offset = getAutoRegionOffset(lat, lng);
  const country = (typeof localStorage !== "undefined" ? localStorage.getItem("dg_country_code") || "" : "").toUpperCase();

  if (offset === -1) {
    return {
      offset: -1,
      name: "South Asia (Local Sighting)",
      authority: country === "PK" ? "Ruet-e-Hilal Committee" : country === "IN" ? "Central Moon Sighting Committee" : "South Asian Moon Sighting",
      description: "1 day behind Saudi astronomical base (-1 day)"
    };
  } else if (offset === 1) {
    return {
      offset: 1,
      name: "Custom Forward (+1 day)",
      authority: "User Offset",
      description: "1 day ahead of astronomical base"
    };
  }
  return {
    offset: 0,
    name: "Umm al-Qura (Standard Base)",
    authority: "Saudi Astronomical Calendar",
    description: "Astronomical calculation (0 offset)"
  };
}

// ─── Client-side Hijri conversion (instant, no API) ───────────────────────

/**
 * Convert Gregorian date to Hijri using browser's Intl API with automatic regional offset.
 * Instant, no network needed.
 * @param {number} gY - Gregorian year
 * @param {number} gM - Gregorian month (1-12)
 * @param {number} gD - Gregorian day
 * @param {number|null} customOffset - optional explicit day offset override
 * @param {number|null} lat - optional latitude
 * @param {number|null} lng - optional longitude
 * @returns {{ year: number, month: number, day: number, offset: number }}
 */
export function gregorianToHijri(gY, gM, gD, customOffset = null, lat = null, lng = null, ignoreManual = false) {
  const offset = customOffset !== null ? customOffset : getAutoRegionOffset(lat, lng, ignoreManual);
  try {
    const date = new Date(gY, gM - 1, gD);
    if (offset !== 0) {
      date.setDate(date.getDate() + offset);
    }
    hijriFormatter ??= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = hijriFormatter.formatToParts(date);
    const year = parseInt(parts.find(p => p.type === 'year')?.value, 10);
    const month = parseInt(parts.find(p => p.type === 'month')?.value, 10);
    const day = parseInt(parts.find(p => p.type === 'day')?.value, 10);
    return { year, month, day, offset };
  } catch {
    return gregorianToHijriFallback(gY, gM, gD, offset);
  }
}

function gregorianToHijriFallback(gY, gM, gD, offset = 0) {
  const date = new Date(gY, gM - 1, gD);
  if (offset !== 0) {
    date.setDate(date.getDate() + offset);
  }
  const adjY = date.getFullYear();
  const adjM = date.getMonth() + 1;
  const adjD = date.getDate();

  const jd = Math.floor((1461 * (adjY + 4800 + Math.floor((adjM - 14) / 12))) / 4)
    + Math.floor((367 * (adjM - 2 - 12 * Math.floor((adjM - 14) / 12))) / 12)
    - Math.floor((3 * Math.floor((adjY + 4900 + Math.floor((adjM - 14) / 12)) / 100)) / 4)
    + adjD - 32075;
  const l = jd - 1948438 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const lr = l - 10631 * n + 354;
  const j = Math.floor((10985 - lr) / 5316) * Math.floor((50 * lr) / 17719)
    + Math.floor(lr / 5670) * Math.floor((43 * lr) / 15238);
  const ld = lr - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50)
    - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const hM = Math.floor((24 * ld) / 709);
  const hD = ld - Math.floor((709 * hM) / 24);
  const hY = 30 * n + j - 30;
  return { year: hY, month: hM, day: hD, offset };
}

/**
 * Convert Hijri date to Gregorian (algorithmic with regional offset).
 */
export function hijriToGregorian(hY, hM, hD, customOffset = null) {
  const offset = customOffset !== null ? customOffset : getAutoRegionOffset();
  const jd = Math.floor((11 * hY + 3) / 30) + 354 * hY + 30 * hM
    - Math.floor((hM - 1) / 2) + hD + 1948438 - 385;
  const l = jd + 68569;
  const n = Math.floor((4 * l) / 146097);
  const ll = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (ll + 1)) / 1461001);
  const lll = ll - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * lll) / 2447);
  const gD = lll - Math.floor((2447 * j) / 80);
  const l2 = Math.floor(j / 11);
  const gM = j + 2 - 12 * l2;
  const gY = 100 * (n - 49) + i + l2;
  const resDate = new Date(gY, gM - 1, gD);
  if (offset !== 0) {
    resDate.setDate(resDate.getDate() - offset);
  }
  return { year: resDate.getFullYear(), month: resDate.getMonth() + 1, day: resDate.getDate() };
}

export function formatHijriDate(hijri) {
  return `${hijri.day} ${HIJRI_MONTHS[hijri.month - 1]} ${hijri.year} AH`;
}

// ─── Strict Islamic Event Rules ─────────────────────────────────────────────
// Generates events strictly based on Hijri month and day.
// Excludes unverified/weakly sourced events (Mawlid, Shab-e-Barat, etc.)
// Adapts automatically to local region since hMonth/hDay are fetched dynamically.

// The 21st night begins at sunset on the civil day labelled 20 Ramadan.
// bukhari-corpus 2017 (Aisha) and 2027 (Abu Sa’id), Sahih, Imam al-Bukhari,
// Darussalam / Al-Bugha edition, checked 2026-12-23.
export const LAST_NIGHTS = "Last ten nights begin at sunset";

export function getStrictIslamicEvents(hMonth, hDay) {
  const events = [];

  // 1. Muharram
  if (hMonth === 1 && hDay === 10) {
    events.push("Day of Ashura");
  }

  // 9. Ramadan
  if (hMonth === 9) {
    if (hDay === 1) events.push("First Day of Ramadan");
    if (hDay === 20) events.push(LAST_NIGHTS);
  }

  // 10. Shawwal
  if (hMonth === 10 && hDay === 1) {
    events.push("Eid-ul-Fitr");
  }

  // 12. Dhul Hijjah
  if (hMonth === 12) {
    if (hDay === 8) events.push("Hajj Starting Day");
    if (hDay === 9) events.push("Day of Arafah");
    if (hDay === 10) events.push("Eid-ul-Adha");
  }

  return events;
}

// ─── Region-Aware Hijri Date Fetchers ─────────────────────────────────────

/**
 * Fetch today's Hijri date with automatic regional moon sighting resolution.
 * @param {number} lat
 * @param {number} lng
 * @param {number|null} customOffset
 * @returns {Promise<{ year: number, month: number, day: number, monthName: string, weekday: string, holidays: string[], offset: number }>}
 */
export async function fetchTodayHijri(lat, lng, customOffset = null) {
  const offset = customOffset !== null ? customOffset : getAutoRegionOffset(lat, lng);
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = today.getMonth() + 1;
  const dd = today.getDate();

  const h = gregorianToHijri(yyyy, mm, dd, offset);
  const weekday = today.toLocaleDateString("en-US", { weekday: "long" });
  return {
    year: h.year,
    month: h.month,
    day: h.day,
    monthName: HIJRI_MONTHS[h.month - 1],
    weekday,
    holidays: getStrictIslamicEvents(h.month, h.day),
    offset,
  };
}

/**
 * Fetch a full Gregorian month's calendar with Hijri dates + holidays adjusted for local region.
 * Returns an array of day objects, one per day.
 * @param {number} year - Gregorian year
 * @param {number} month - Gregorian month (1-12)
 * @param {number} lat
 * @param {number} lng
 * @param {number|null} customOffset
 * @returns {Promise<Array<{ day: number, hijri: { year: number, month: number, day: number, monthName: string }, holidays: string[], offset: number }>>}
 */
export async function fetchMonthCalendar(year, month, lat, lng, customOffset = null) {
  const offset = customOffset !== null ? customOffset : getAutoRegionOffset(lat, lng);
  const daysInMonth = new Date(year, month, 0).getDate();
  const result = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const h = gregorianToHijri(year, month, d, offset);
    result.push({
      day: d,
      hijri: {
        year: h.year,
        month: h.month,
        day: h.day,
        monthName: HIJRI_MONTHS[h.month - 1],
      },
      holidays: getStrictIslamicEvents(h.month, h.day),
      offset,
    });
  }
  return result;
}

/**
 * Fetch upcoming Islamic holidays/events for the next N months from Aladhan API.
 * Scans upcoming Gregorian months and collects all holidays found.
 * @param {number} lat
 * @param {number} lng
 * @param {number} monthsAhead - How many months to scan (default 13)
 * @param {number|null} customOffset
 * @returns {Promise<Array<{ label, gregorianDate: Date, hijriDate: string, daysUntil: number }>>}
 */
export async function fetchUpcomingEvents(lat, lng, monthsAhead = 13, customOffset = null, origin = new Date()) {
  const offset = customOffset !== null ? customOffset : getAutoRegionOffset(lat, lng);
  const key = cacheKey("events", origin.toDateString(), lat?.toFixed(2), lng?.toFixed(2), monthsAhead, offset);
  if (cache[key]) return cache[key];

  const today = new Date(origin);
  today.setHours(0, 0, 0, 0);
  const events = [];
  const seen = new Set();

  for (let mOffset = 0; mOffset < monthsAhead; mOffset++) {
    const d = new Date(today.getFullYear(), today.getMonth() + mOffset, 1);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;

    try {
      const calData = await fetchMonthCalendar(year, month, lat, lng, offset);
      for (const dayData of calData) {
        if (dayData.holidays && dayData.holidays.length > 0) {
          const gregDate = new Date(year, month - 1, dayData.day);
          gregDate.setHours(0, 0, 0, 0);
          const daysUntil = Math.round((gregDate - today) / (1000 * 60 * 60 * 24));
          if (daysUntil < 0) continue;

          for (const label of dayData.holidays) {
            const uniqueKey = label; // deduplicate by label to show multi-day events only once
            if (seen.has(uniqueKey)) continue;
            seen.add(uniqueKey);

            events.push({
              label,
              gregorianDate: gregDate,
              hijriDate: `${dayData.hijri.day} ${dayData.hijri.monthName} ${dayData.hijri.year}`,
              hijriMonth: dayData.hijri.month,
              hijriDay: dayData.hijri.day,
              hijriYear: dayData.hijri.year,
              daysUntil: Math.max(0, daysUntil),
            });
          }
        }
      }
    } catch {
      // Skip failed months
    }
  }

  events.sort((a, b) => a.daysUntil - b.daysUntil);
  cache[key] = events;
  return events;
}
