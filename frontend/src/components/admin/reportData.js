export const sum = (rows, key) => rows.reduce((n, r) => n + r[key], 0);
export const fmt = (n) => n.toLocaleString("en-US");
export const dayText = (iso) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const numeric = [
  "accounts",
  "quran",
  "hadith",
  "duas",
  "audio",
  "searches",
  "empty",
  "signed",
];
const columns = ["date", "events", ...numeric];

// Accept only a complete UTC series of counts. Never export other RPC fields.
export function readSeries(series) {
  if (!Array.isArray(series) || series.length !== 60)
    throw new Error("Incomplete report");
  return series.map((source, i) => {
    const { date } = source;
    const time = Date.parse(date);
    if (
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(time) ||
      new Date(time).toISOString().slice(0, 10) !== date ||
      (i && time - Date.parse(series[i - 1].date) !== 86400000)
    )
      throw new Error("Unexpected report date");
    const row = { date };
    for (const key of numeric) {
      if (!Number.isSafeInteger(source[key]) || source[key] < 0)
        throw new Error("Invalid report count");
      row[key] = source[key];
    }
    row.events = row.quran + row.hadith + row.duas + row.audio + row.searches;
    if (
      !Number.isSafeInteger(row.events) ||
      row.signed > row.events ||
      row.empty > row.searches
    )
      throw new Error("Inconsistent report counts");
    return row;
  });
}

export function reportCsv(rows) {
  const header =
    "date_utc,events,new_accounts,quran_opens,hadith_opens,dua_opens,audio_plays,hadith_searches,searches_without_results,signed_in_events";
  return [
    header,
    ...rows.map((row) => columns.map((key) => row[key]).join(",")),
  ].join("\r\n");
}

export function exportRows(rows) {
  const url = URL.createObjectURL(
    new Blob([reportCsv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "Safw-analytics-" + rows[0].date + "-to-" + rows.at(-1).date + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
