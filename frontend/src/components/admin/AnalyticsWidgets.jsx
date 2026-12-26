import { useId, useState } from "react";
import { fmt, dayText } from "./reportData";

function curve(values, width, height, max) {
  const step = width / (values.length - 1);
  const ys = values.map((n) => height - (height * n) / max);
  return ys
    .map((y, i) =>
      i
        ? "C" +
          (i - 0.55) * step +
          " " +
          ys[i - 1] +
          "," +
          (i - 0.45) * step +
          " " +
          y +
          "," +
          i * step +
          " " +
          y
        : "M0 " + y,
    )
    .join(" ");
}
export function Spark({ series, color }) {
  const id = useId();
  const low = Math.min(...series) * 0.76;
  const d = curve(
    series.map((v) => v - low),
    100,
    32,
    Math.max(...series) - low || 1,
  );
  return (
    <svg className="sp" viewBox="-2 -4 104 42" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0%" y2="100%">
          <stop stopColor={color} stopOpacity=".3" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + " L100 36 H0 Z"} fill={"url(#" + id + ")"} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
function ceiling(max) {
  const interval = 10 ** Math.max(0, Math.floor(Math.log10(max / 4 || 1)));
  return Math.ceil(max / 4 / interval) * interval * 4;
}
export function Trend({ rows, previous, metric }) {
  const [compare, setCompare] = useState(true);
  const [point, select] = useState(null);
  const [shape, setShape] = useState("line");
  const active = rows.map((d) => d[metric.key]),
    prior = previous.map((d) => d[metric.key]);
  const max = ceiling(Math.max(1, ...active, ...(compare ? prior : []))) || 4;
  const i = point ?? active.length - 1,
    pos =
      shape === "line"
        ? (i / (rows.length - 1)) * 100
        : (100 * (i + 0.5)) / rows.length;
  const line = curve(active, 660, 216, max),
    dashed = curve(prior, 660, 216, max);
  const fraction = (n) => 100 - (n / max) * 100 + "%";
  const id = useId();
  const shown = new Set(
    Array.from({ length: rows.length === 7 ? 4 : 6 }, (_, j) =>
      Math.round(((rows.length - 1) * j) / (rows.length === 7 ? 3 : 5)),
    ),
  );
  function move(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - box.left) / box.width;
    const index =
      shape === "line"
        ? Math.round(ratio * (rows.length - 1))
        : Math.floor(ratio * rows.length);
    select(Math.min(rows.length - 1, Math.max(0, index)));
  }
  return (
    <section className="panel trend">
      <div className="row">
        <h2>{metric.title}</h2>
        <div className="seg">
          {["line", "bar"].map((name) => (
            <button
              key={name}
              aria-label={name + " chart"}
              aria-pressed={shape === name}
              onClick={() => setShape(name)}
            >
              <svg
                viewBox="0 0 18 18"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path
                  d={
                    name === "line"
                      ? "M2 13l5-6 4 3 5-7"
                      : "M3 15V9M9 15V3M15 15V6"
                  }
                />
              </svg>
            </button>
          ))}
        </div>
      </div>
      <div className="legends">
        <span>
          <i />
          Selected period
        </span>
        <button aria-pressed={compare} onClick={() => setCompare(!compare)}>
          <i />
          Previous period
        </button>
      </div>
      <div
        className="plot"
        tabIndex={0}
        role="slider"
        aria-label="Daily totals"
        aria-valuenow={i + 1}
        aria-valuemin={1}
        aria-valuemax={rows.length}
        aria-valuetext={
          dayText(rows[i].date) +
          ", " +
          fmt(active[i]) +
          (compare ? ", previous " + fmt(prior[i]) : "")
        }
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            select(
              Math.max(
                0,
                Math.min(rows.length - 1, i + (e.key === "ArrowLeft" ? -1 : 1)),
              ),
            );
          }
          if (e.key === "Escape") select(null);
          if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            select(e.key === "Home" ? 0 : rows.length - 1);
          }
        }}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") select(null);
        }}
        onBlur={() => select(null)}
      >
        {[4, 3, 2, 1, 0].map((v) => (
          <div className="tick" key={v} style={{ top: 25 * (4 - v) + "%" }}>
            <span>{fmt((max * v) / 4)}</span>
          </div>
        ))}
        <svg
          className="graph"
          viewBox="0 0 660 216"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={id} x2="0%" y2="100%">
              <stop stopColor={metric.ink} stopOpacity=".23" />
              <stop offset="1" stopColor={metric.ink} stopOpacity=".012" />
            </linearGradient>
          </defs>
          {shape === "line" ? (
            <path d={line + " L660 216 H0Z"} fill={"url(#" + id + ")"} />
          ) : (
            active.map((n, j) => (
              <rect
                key={j}
                rx="3"
                fill={metric.ink}
                opacity={j === i ? 1 : 0.75}
                x={(j * 660) / active.length + 3}
                width={660 / active.length - 6}
                y={216 - (216 * n) / max}
                height={(216 * n) / max}
              />
            ))
          )}
          {compare && (
            <path
              d={dashed}
              transform={
                shape === "bar"
                  ? "translate(" +
                    330 / rows.length +
                    " 0) scale(" +
                    (rows.length - 1) / rows.length +
                    " 1)"
                  : undefined
              }
              stroke="#8594ad"
              vectorEffect="non-scaling-stroke"
              strokeWidth="1.9"
              fill="none"
              strokeDasharray="5 6"
              strokeLinecap="round"
            />
          )}
          {shape === "line" && (
            <path
              d={line}
              stroke={metric.ink}
              strokeWidth="2.9"
              fill="none"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        <div
          className="pin"
          style={{ left: pos + "%", top: fraction(active[i]) }}
        />
        {point !== null && (
          <div className="cross" style={{ left: pos + "%" }}>
            <div className={"bubble " + (pos > 55 ? "right" : "")}>
              <b>{dayText(rows[i].date)}</b> · {fmt(active[i])}
              {compare && (
                <small>
                  {dayText(previous[i].date)} · {fmt(prior[i])}
                </small>
              )}
            </div>
          </div>
        )}
        {[...shown].map((j, ix) => (
          <small
            className={"xdate " + (rows.length === 7 ? "" : "x" + ix)}
            key={j}
            style={{ left: (j / (rows.length - 1)) * 100 + "%" }}
          >
            {dayText(rows[j].date)}
          </small>
        ))}
      </div>
    </section>
  );
}
