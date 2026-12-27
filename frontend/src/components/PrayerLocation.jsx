import { useEffect, useState, useRef } from "react";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { scheduleAt } from "@/lib/prayerSchedule";

const cities = [
  ["Srinagar",34.0837,74.7973,"Asia/Kolkata","IN"],
  ["Bengaluru",12.9716,77.5946,"Asia/Kolkata","IN"],
  ["New Delhi",28.6139,77.209,"Asia/Kolkata","IN"],
  ["Makkah",21.3891,39.8579,"Asia/Riyadh","SA"],
].map(([name,lat,lng,timezone,country]) => ({name,lat,lng,timezone,country}));

function validPlace(place) {
  if (!Number.isFinite(place?.lat) || Math.abs(place.lat) > 90 ||
      !Number.isFinite(place.lng) || Math.abs(place.lng) > 180) return false;
  try {
    new Intl.DateTimeFormat("en", {timeZone:place.timezone});
    return true;
  } catch {
    return false;
  }
}

function savedLocation() {
  try {
    const value = JSON.parse(localStorage.getItem("dg_location"));
    if (!validPlace(value)) return null;
    const name = value.name || localStorage.getItem("dg_location_name") || "My location";
    return {...cities.find(c => c.name === name), ...value, name};
  } catch { return null; }
}

export function usePlace() {
  const [place, setPlace] = useState(savedLocation);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    function sync(event) {
      if (event.type === "storage" && event.key && event.key !== "dg_location") return;
      const next = savedLocation();
      setPlace(prev => JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
    }
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("safw-place", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("safw-place", sync);
    };
  }, []);
  function select(value) {
    if (!validPlace(value)) return;
    try {
      localStorage.setItem("dg_location", JSON.stringify(value));
      localStorage.setItem("dg_location_name", value.name);
      localStorage.setItem("dg_country_code", value.country || "");
      window.dispatchEvent(new Event("safw-place"));
    } catch {
      toast.info("Location is temporary. Allow site storage to remember it.");
    }
    setPlace(value);
    setOpen(false);
  }
  const choose = () => setOpen(true);
  const picker = <button className="city" onClick={choose}><MapPin size={16}/><span className="truncate">{place?.name || "Set location"}</span></button>;
  const dialog = open && <LocationDialog onSelect={select} onClose={() => setOpen(false)}/>;
  return {place, picker, dialog, choose};
}

export function useSchedule(place) {
  const [method, setMethod] = useState(() => localStorage.getItem("dg_calc_method") || "karachi");
  const [school, setSchool] = useState(() => localStorage.getItem("dg_juristic") || "shafi");
  const [now, refresh] = useState(Date.now);
  useEffect(() => {
    const update = () => refresh(Date.now());
    const timer = setTimeout(update, 60005 - Date.now() % 60000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [now]);
  return {...scheduleAt(now, place, method, school), method, school,
    changeMethod(id) { localStorage.setItem("dg_calc_method",id); setMethod(id); },
    changeSchool(id) { localStorage.setItem("dg_juristic",id); setSchool(id); }};
}

function LocationDialog({onSelect, onClose}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");
  const [locating, setLocating] = useState(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useEffect(() => {
    const term = query.trim();
    setResults([]);
    setMessage("");
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setMessage("Searching…");
      try {
        const res = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=6&name=" + encodeURIComponent(term), {signal:controller.signal});
        if (!res.ok) throw new Error();
        const data = await res.json();
        const matches = (data.results || []).map(city => ({
          name:city.name, lat:city.latitude, lng:city.longitude, timezone:city.timezone,
          country:city.country_code, region:[city.admin1, city.country].filter(Boolean).join(", ")
        })).filter(validPlace);
        if (controller.signal.aborted) return;
        setResults(matches);
        setMessage(matches.length ? "" : "Try another city name.");
      } catch {
        if (!controller.signal.aborted) setMessage("City search unavailable. Try your device location.");
      }
    },350);
    return () => {controller.abort(); clearTimeout(timer);};
  },[query]);

  function locate() {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (!active.current) return;
      onSelect({source:"device",name:"My location",lat:coords.latitude,lng:coords.longitude,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});
    },() => {setLocating(false);setMessage("Location unavailable. Search for a city instead.");}, {timeout:10000});
  }
  const options = results.length ? results : cities.filter(c => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <Dialog open onOpenChange={onClose}>
    <DialogContent className="max-h-[85dvh] overflow-auto sm:max-w-md">
      <DialogTitle>Choose your city</DialogTitle>
      <DialogDescription>Safw uses this location for prayer times, Qibla and the calendar on this device.</DialogDescription>
      <label className="sf-search-field flex items-center gap-2 rounded-xl border px-3"><Search size={18}/>
        <input maxLength={100} aria-label="Search cities" className="min-w-0 flex-1 bg-transparent py-3" placeholder="City name" value={query} onChange={e => setQuery(e.target.value)}/>
      </label>
      {navigator.geolocation && <button disabled={locating} onClick={locate} className="dg-button"><LocateFixed size={17}/>{locating ? "Locating…" : "Use my location"}</button>}
      <div className="divide-y">
        {options.map(city => <button key={city.lat + "/" + city.lng} className="flex w-full items-center gap-3 py-3 text-left" onClick={() => onSelect(city)}>
          <MapPin size={16}/>{city.name}<small className="ml-auto text-muted-foreground">{city.region || city.country}</small>
        </button>)}
      </div>
      <small role="status">{message}</small>
    </DialogContent>
  </Dialog>;
}
