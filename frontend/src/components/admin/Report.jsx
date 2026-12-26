import { useState } from "react";
import { Link } from "react-router-dom";
import {
  RefreshCw,
  ArrowDownRight,
  ArrowUpRight,
  AudioLines,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  Download,
  BookOpen,
  Hand,
  Headphones,
  Search,
  ScrollText,
  UserRoundPlus,
  ArrowLeft,
  MousePointerClick,
  UsersRound,
} from "lucide-react";
import { SafwLogo } from "../SafwLogo";
import { fmt, sum, dayText } from "./reportData";
import { Spark, Trend } from "./AnalyticsWidgets";
import "./report.css";

const metrics = [
  {
    label: "Total events",
    key: "events",
    title: "Activity over time",
    icon: ChartNoAxesCombined,
    ink: "#087a64",
    tint: "#ddf5ec",
  },
  {
    label: "New accounts",
    key: "accounts",
    title: "Verified sign-ups",
    icon: UserRoundPlus,
    ink: "#586aca",
    tint: "#e9edff",
  },
  {
    label: "Audio plays",
    key: "audio",
    title: "Audio plays",
    icon: AudioLines,
    ink: "#a3610c",
    tint: "#fff1d9",
  },
  {
    label: "Hadith searches",
    key: "searches",
    title: "Hadith searches",
    icon: Search,
    ink: "#16778d",
    tint: "#def3f9",
  },
];
const usage = [
  ["quran", "Quran", BookOpen, "#086852"],
  ["hadith", "Hadith", ScrollText, "#41ae95"],
  ["duas", "Dua", Hand, "#8794dc"],
  ["audio", "Audio", Headphones, "#e8ae53"],
  ["searches", "Search", Search, "#a3cdd8"],
];
function Change({ current, previous }) {
  if (!previous)
    return (
      <span className="change" title="No previous count for comparison">
        —
      </span>
    );
  if (previous === current) return <span className="change">0%</span>;
  const v = (current / previous - 1) * 100,
    Arrow = v >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={"change" + (v < 0 ? " down" : "")}>
      <Arrow size={14} strokeWidth={2.5} aria-hidden />
      {v < 0 ? "−" : "+"}
      {Math.abs(v).toFixed(1)}%
    </span>
  );
}
function Distribution({ rows }) {
  const [selected, set] = useState(null);
  const total = sum(rows, "events");
  const data = usage.map(([key, label, icon, ink]) => ({
    key,
    label,
    icon,
    ink,
    count: sum(rows, key),
    ratio: total ? (sum(rows, key) / total) * 100 : 0,
  }));
  return (
    <section className="panel distribution" id="content">
      <h2>Feature mix</h2>
      <div className="ringwrap">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          {!total && (
            <circle
              cx="100"
              cy="100"
              r="86"
              stroke="#e4ece8"
              strokeWidth="21"
              fill="none"
            />
          )}
          {data.map(
            ({ ink, ratio, key }, i) =>
              ratio > 0 && (
                <circle
                  key={key}
                  pathLength="100"
                  cx="100"
                  cy="100"
                  r="86"
                  stroke={ink}
                  strokeWidth={selected === i ? 25 : 21}
                  fill="none"
                  strokeDasharray={
                    (ratio === 100
                      ? 100
                      : ratio - Math.min(0.8, ratio * 0.12)) + " 100"
                  }
                  strokeDashoffset={
                    -data.slice(0, i).reduce((s, d) => s + d.ratio, 0)
                  }
                  opacity={selected !== null && selected !== i ? 0.48 : 1}
                />
              ),
          )}
        </svg>
        <div>
          <strong>
            {fmt(selected === null ? total : data[selected].count)}
          </strong>
          <span>{selected === null ? "Events" : data[selected].label}</span>
        </div>
      </div>
      <div className="mixlist">
        {data.map(({ ink, label, ratio, key, count }, i) => (
          <button
            key={key}
            onClick={() => set(i === selected ? null : i)}
            aria-pressed={i === selected}
            title={fmt(count) + " events"}
          >
            <i style={{ background: ink }} />
            {label}
            <b>{ratio.toFixed(1)}%</b>
          </button>
        ))}
      </div>
    </section>
  );
}
function Audience({ rows }) {
  const total = sum(rows, "events"),
    signed = sum(rows, "signed"),
    searches = sum(rows, "searches"),
    missing = sum(rows, "empty");
  return (
    <section className="panel audience" id="audience">
      <h2>Audience activity</h2>
      <div className="ratio">
        <strong>
          {total ? ((signed / total) * 100).toFixed(1) + "%" : "—"}
        </strong>{" "}
        of events from signed-in readers
      </div>
      <div
        className="track"
        style={!total ? { background: "#e4ece8" } : undefined}
      >
        <i style={{ width: total ? (100 * signed) / total + "%" : "0%" }} />
      </div>
      <div className="split">
        <span>
          <i />
          Signed in <b>{fmt(signed)}</b>
        </span>
        <span>
          <i />
          Guest <b>{fmt(total - signed)}</b>
        </span>
      </div>
      <div className="quality">
        <div className="square">
          <MousePointerClick size={19} />
        </div>
        <div>
          <h3>Search success</h3>
          <small>
            {searches
              ? fmt(missing) + " searches with no results"
              : "No searches in this period"}
          </small>
        </div>
        <b>
          {searches ? ((1 - missing / searches) * 100).toFixed(1) + "%" : "—"}
        </b>
      </div>
    </section>
  );
}
export default function Report({
  dates,
  onRefresh,
  onExport,
  busy,
  exportError,
}) {
  const [range, setRange] = useState(14),
    [metric, setMetric] = useState(metrics[0]);
  const rows = dates.slice(-range),
    previous = dates.slice(-2 * range, -range);
  const compareStart = dayText(previous[0].date),
    end = dayText(previous.at(-1).date);
  return (
    <div className="safw-report">
      <header>
        <div className="wrap head">
          <Link to="/" className="brand" aria-label="Safw home">
            <SafwLogo size={35} />
            Safw
          </Link>
          <span className="slash" /> <strong className="section">Admin</strong>
          <button
            className="refresh"
            type="button"
            aria-label="Refresh analytics"
            onClick={onRefresh}
            disabled={busy}
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <Link to="/" className="back">
            <ArrowLeft size={16} /> Back to Safw
          </Link>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>Analytics overview</h1>
            <p>
              {dayText(rows[0].date)}
              {rows[0].date.slice(0, 4) !== rows.at(-1).date.slice(0, 4)
                ? ", " + rows[0].date.slice(0, 4)
                : ""}{" "}
              – {dayText(rows.at(-1).date)}, {rows.at(-1).date.slice(0, 4)}{" "}
              &nbsp;·&nbsp; UTC
            </p>
          </div>
          <div className="controls">
            <label>
              <CalendarDays size={17} />
              Last {range} days <ChevronDown size={15} />
              <select
                aria-label="Date range"
                value={range}
                onChange={(e) => setRange(+e.target.value)}
              >
                {[7, 14, 30].map((n) => (
                  <option key={n} value={n}>
                    Last {n} days
                  </option>
                ))}
              </select>
            </label>
            <button
              className="export"
              disabled={busy}
              onClick={() => onExport(range)}
            >
              <Download size={17} />
              {busy ? "Exporting…" : "Export CSV"}
            </button>
          </div>
        </div>
        {exportError && <p role="alert">{exportError}</p>}
        <div className="metrics">
          {metrics.map((m) => {
            const Icon = m.icon,
              n = sum(rows, m.key);
            return (
              <button
                className="metric"
                aria-pressed={m.key === metric.key}
                key={m.key}
                onClick={() => setMetric(m)}
                style={{ "--ink": m.ink, "--tint": m.tint }}
              >
                <span className="name">
                  <span className="square">
                    <Icon size={18} />
                  </span>
                  {m.label}
                </span>
                <strong>{fmt(n)}</strong>
                <Change current={n} previous={sum(previous, m.key)} />
                <Spark
                  series={rows.map((r) => r[m.key])}
                  color={m === metric ? "#84edca" : m.ink}
                />
              </button>
            );
          })}
        </div>
        <div className="content" style={{ "--ink": metric.ink }}>
          <Trend
            key={range + metric.key}
            rows={rows}
            previous={previous}
            metric={metric}
          />
          <Distribution rows={rows} />
          <section className="panel ranking">
            <div className="row">
              <h2>Feature performance</h2>
              <span>
                vs. {compareStart} – {end}
              </span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Feature</th>
                  <th>Events</th>
                  <th>Share</th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {usage.map(([key, label, Icon, ink]) => {
                  const n = sum(rows, key),
                    pct = (100 * n) / (sum(rows, "events") || 1);
                  return (
                    <tr key={key}>
                      <td>
                        <div>
                          <Icon size={17} color="#126450" />
                          {label}
                        </div>
                      </td>
                      <td>{fmt(n)}</td>
                      <td>
                        <span className="strip">
                          <i style={{ width: pct + "%", background: ink }} />
                        </span>
                        {pct.toFixed(1)}%
                      </td>
                      <td>
                        <Change current={n} previous={sum(previous, key)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <Audience rows={rows} />
        </div>
        <footer>
          <UsersRound size={15} /> Daily totals include today in UTC. A dash
          means there is no baseline for comparison.
        </footer>
      </main>
    </div>
  );
}
