import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const count = n => n.toLocaleString("en-US");
const date = iso => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
  day: "numeric", month: "short", timeZone: "UTC"
});

export function Metric({icon: Icon, label, value}) {
  return <div className="min-w-0 rounded-2xl bg-accent p-4">
    <Icon size={19} className="mb-3 text-primary" aria-hidden />
    <p className="text-2xl font-semibold tabular-nums">{count(value)}</p>
    <p className="text-sm text-muted-foreground">{label}</p>
  </div>;
}

export function Breakdown({title, rows, note}) {
  const total = rows.reduce((sum, [,value]) => sum + value, 0);
  return <section className="tool-card">
    <h2 className="mb-1 text-base font-semibold">{title}</h2>
    <p className="text-xs text-muted-foreground">{note}</p>
    <ul className="mt-4 space-y-4">
      {rows.map(([label,value]) => <li key={label}>
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
          <span>{label}</span><strong className="tabular-nums">{count(value)}</strong>
        </div>
        <div className="h-1.5 rounded-full bg-accent">
          <div className="h-full rounded-full bg-primary" style={{width: total ? (100*value/total)+"%" : 0}} />
        </div>
      </li>)}
    </ul>
  </section>;
}

export function ActivityChart({days, hours}) {
  const [metric,setMetric] = useState("events");
  const [selected,setSelected] = useState(null);
  const isHourly = metric === "hours";
  const points = (isHourly ? hours : days).map(row => ({
    label: isHourly ? String(row.hour).padStart(2,"0")+":00" : date(row.day),
    value: metric === "signups" ? row.signups : row.events,
  }));
  const peak = Math.max(1,...points.map(p=>p.value));
  const at = selected ?? (isHourly ? Math.max(0,points.findIndex(p=>p.value===peak)) : points.length-1);
  const current = points[at] ?? points[0];
  const unit = value => (metric === "signups" ? "confirmed sign-up" : "event") + (value === 1 ? "" : "s");
  return <section className="tool-card">
    <div className="tool-switch">
      {[["events","Activity"],["signups","Sign-ups"],["hours","Hours"]].map(([id,name]) =>
        <button key={id} aria-pressed={metric===id} onClick={()=>{setMetric(id);setSelected(null);}}>{name}</button>)}
    </div>
    <div className="mb-4 flex items-center justify-between gap-1">
      <button className="tool-icon disabled:opacity-40" aria-label={isHourly ? "Previous hour" : "Previous day"}
        disabled={at===0} onClick={()=>setSelected(at-1)}><ChevronLeft size={18}/></button>
      <p className="text-center text-sm" aria-live="polite">
        <strong>{current.label}</strong> · {count(current.value)} {unit(current.value)}
      </p>
      <button className="tool-icon disabled:opacity-40" aria-label={isHourly ? "Next hour" : "Next day"}
        disabled={at===points.length-1} onClick={()=>setSelected(at+1)}><ChevronRight size={18}/></button>
    </div>
    <div className="flex h-36 items-end gap-1">
      {points.map((point,i) => <button key={point.label} type="button"
        className="flex h-full min-w-0 flex-1 items-end rounded-t-md focus-visible:outline-primary"
        aria-label={point.label+" · "+count(point.value)+" "+unit(point.value)}
        aria-pressed={current===point} onClick={()=>setSelected(i)} onFocus={()=>setSelected(i)}>
        <span aria-hidden className={"block w-full rounded-t-md "+(current===point?"bg-primary":"bg-primary/40")}
          style={{height:point.value ? Math.max(5,100*point.value/peak)+"%" : "2px"}} />
      </button>)}
    </div>
    <div className="mt-2 flex justify-between text-xs text-muted-foreground">
      <span>{points[0].label}</span><span>UTC</span><span>{points.at(-1).label}</span>
    </div>
    <p className="mt-3 text-xs text-muted-foreground">
      {isHourly ? "Events grouped by hour over the last 14 days." : "Last 14 days including today. Select a day to see its total."}
    </p>
  </section>;
}
