import { LibraryHeader } from "@/components/LibraryHeader";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays, Heart, MapPin, Plane, ArrowLeftRight, Calculator, Settings, CircleHelp,
  UserRound, Bookmark, ChevronRight, Compass, Search, X, Sunrise, CircleDotDashed, Star,
} from "lucide-react";

const sections = [
  {
    title: "Daily worship",
    items: [
      ["/prayer-times", "Prayer times", "Schedule and monthly timetable", Sunrise],
      ["/more/qibla", "Qibla finder", "Direction to the Ka'bah", Compass],
      ["/more/tasbih", "Tasbih", "Count your dhikr", CircleDotDashed],
      ["/more/names-of-allah", "99 Names of Allah", "Names and their meanings", Star],
    ],
  },
  {
    title: "Planning & tools",
    items: [
      ["/more/calendar", "Islamic calendar", "Hijri dates and events", CalendarDays],
      ["/more/date-converter", "Date converter", "Hijri and Gregorian dates", ArrowLeftRight],
      ["/more/zakat", "Zakat calculator", "Estimate your Zakat", Calculator],
    ],
  },
  {
    title: "Guides",
    items: [
      ["/more/hajj-guide", "Hajj guide", "Follow each stage of Hajj", MapPin],
      ["/more/umrah-guide", "Umrah guide", "Prepare for your pilgrimage", Plane],
      ["/more/menstrual-guide", "Menstrual guide", "Worship and menstruation", Heart],
    ],
  },
  {
    title: "Your space",
    items: [
      ["/bookmarks", "Bookmarks", "Saved readings and answers", Bookmark],
      ["/more/profile", "Profile", "Manage your account", UserRound],
      ["/more/settings", "Settings", "Your app preferences", Settings],
      ["/more/help", "Help & about", "FAQs and app information", CircleHelp],
    ],
  },
];

export default function More() {
  const [open,setOpen]=useState(false);
  const [query, setQuery] = useState("");
  const filtered = sections.map(({ title, items }) => ({
    title, items: items.filter(([, name, description]) =>
      [title, name, description].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
  })).filter(section => section.items.length);
  return (
    <div className="dg-more">
      <div className="page-heading flex-wrap">
        <LibraryHeader title="More" arabic="المزيد" searching={open} onSearch={() => {
          setOpen(value => !value);
          setQuery("");
        }} />
        {open && <div className="cream flex h-12 w-full max-w-sm items-center gap-3 rounded-xl bg-card px-4 text-foreground focus-within:ring-2 focus-within:ring-amber-200">
          <Search size={19} aria-hidden className="text-primary" />
          <input autoFocus className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
            aria-label="Search tools, guides and settings" placeholder="Search tools, guides and settings"
            value={query} onChange={e => setQuery(e.target.value)} />
          {query && <button className="p-2" aria-label="Clear search" onClick={() => setQuery("")}><X size={18}/></button>}
        </div>}
      </div>
      <div className="mt-7 grid items-start gap-6 md:grid-cols-2">
        {filtered.map(({title, items}) => (
          <section key={title} className="cream px-5 py-2 sm:px-6">
            <h2 className="pb-2 pt-3 text-xl font-semibold">{title}</h2>
            <div className="divide-y">
              {items.map(([to, name, description, Icon]) => (
                <Link key={to} to={to} className="group flex items-center gap-4 py-3.5">
                  <span className="dg-round shrink-0 bg-card"><Icon size={21} strokeWidth={1.7}/></span>
                  <div className="flex-1">
                    <h3 className="font-medium group-hover:text-primary">{name}</h3>
                    <p className="text-[13px] text-muted-foreground">{description}</p>
                  </div>
                  <ChevronRight aria-hidden size={18} className="text-muted-foreground group-hover:text-primary"/>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      {!filtered.length && <p role="status" className="py-10 text-center">No matches. Try “Qibla” or “calendar”.</p>}
    </div>
  );
}
