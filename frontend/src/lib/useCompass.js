import { useEffect, useState } from "react";
import { calculateQibla } from "./qibla";

export function directionDelta(bearing, heading) {
  return ((bearing - heading % 360 + 540) % 360) - 180;
}

// Relative alpha has an arbitrary zero. Only use readings tied to north.
export function readHeading(event, rotation = 0) {
  const ios = event.webkitCompassHeading;
  let heading;
  if (Number.isFinite(ios) && ios >= 0) {
    heading = ios;
  } else if ((event.absolute || event.type === "deviceorientationabsolute") && Number.isFinite(event.alpha)) {
    heading = 360 - event.alpha;
  } else {
    return null;
  }
  return (heading + rotation + 360) % 360;
}

// A saved choice lets us listen silently. Only an actual heading confirms access.
const compassKey = "safw:compass";
let sessionGrant = false;
let pendingGrant;
function rememberCompass(on) {
  try {
    if (on) localStorage.setItem(compassKey, "on");
    else localStorage.removeItem(compassKey);
    sessionGrant = false;
  } catch { sessionGrant = on; }
  window.dispatchEvent(new Event("safw:compass-access"));
}
function optedIn() {
  try { return sessionGrant || localStorage.getItem(compassKey) === "on"; }
  catch { return sessionGrant; }
}

function useCompass(enabled) {
  const [deviceHeading, setHeading] = useState(null);
  const [status, setStatus] = useState("checking");
  const [needsCalibration, setCalibration] = useState(false);
  const [blocked,setBlocked]=useState(false);
  const [attempt, setAttempt] = useState(0);

  async function enableCompass() {
    try {
      if (typeof window.DeviceOrientationEvent?.requestPermission === "function") {
        // A grant can finish while the reader navigates from Home to Qibla.
        // Share that result without a second prompt or a cached heading.
        pendingGrant ??= Promise.resolve(window.DeviceOrientationEvent.requestPermission(true))
          .then(value=>{rememberCompass(value==="granted");return value;})
          .finally(()=>{pendingGrant=undefined;});
        if(await pendingGrant!=="granted")setStatus("denied");
        return;
      }
      setAttempt(n => n + 1);
    } catch {
      setStatus("denied");
    }
  }

  useEffect(()=>{
    function changed(event){
      if(event.type==="storage" && event.key!==null && event.key!==compassKey)return;
      setBlocked(event.type!=="storage" && !optedIn());
      setAttempt(n=>n+1);
    }
    window.addEventListener("safw:compass-access",changed);
    window.addEventListener("storage",changed);
    return ()=>{
      window.removeEventListener("safw:compass-access",changed);
      window.removeEventListener("storage",changed);
    };
  },[]);

  useEffect(() => {
    setHeading(null);
    setCalibration(false);
    if (!enabled) return;
    if (window.isSecureContext === false) {
      setStatus("insecure");
      return;
    }
    const orientation = window.DeviceOrientationEvent;
    if (!orientation && !("ondeviceorientationabsolute" in window)) {
      setStatus("unsupported");
      return;
    }
    if (typeof orientation?.requestPermission === "function" && !optedIn()) {
      setStatus(blocked ? "denied" : "needsPermission");
      return;
    }

    let last = null;
    let timer;
    function update(event) {
      const angle = window.screen?.orientation?.angle ?? window.orientation ?? 0;
      const heading = readHeading(event, angle);
      if (heading === null) return;
      const accuracy = event.webkitCompassAccuracy;
      setCalibration(Number.isFinite(accuracy) && (accuracy < 0 || accuracy > 25));
      // Unwrap north crossings so the dial turns through 0° without spinning back.
      last = last === null ? heading : last + directionDelta(heading, last);
      setHeading(Math.round(last));
      setStatus("active");
      clearTimeout(timer);
    }
    function stop() {
      clearTimeout(timer);
      window.removeEventListener("deviceorientationabsolute", update);
      window.removeEventListener("deviceorientation", update);
    }
    function listen(event) {
      if(event?.type==="pageshow" && !event.persisted)return;
      stop();
      last = null;
      setHeading(null);
      setCalibration(false);
      setStatus("checking");
      if (document.hidden) return;
      window.addEventListener("deviceorientationabsolute", update);
      window.addEventListener("deviceorientation", update);
      timer = setTimeout(() => {
        // A stationary phone or a slow sensor is not a permission denial.
        // Keep listening even while a manual retry is available.
        setStatus(optedIn() ? "waiting" : "unavailable");
      }, 10000);
    }
    listen();
    document.addEventListener("visibilitychange", listen);
    window.addEventListener("pageshow", listen);
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", listen);
      window.removeEventListener("pageshow",listen);
      window.removeEventListener("pagehide",stop);
    };
  }, [enabled, attempt, blocked]);

  return {deviceHeading, status, needsCalibration, enableCompass};
}

// Only follow a device location selected by the user. Leave a manually chosen city fixed.
function usePosition(place) {
  const [fix, setFix] = useState(null);
  useEffect(() => {
    if (place?.source !== "device" || !navigator.geolocation?.watchPosition) return;
    let id;
    let disposed = false;
    async function follow() {
      // A new prompt must always originate from the location picker.
      if (!navigator.permissions?.query) return;
      try {
        const permission = await navigator.permissions.query({name:"geolocation"});
        if (disposed || permission.state !== "granted") return;
        id = navigator.geolocation.watchPosition(({coords}) => {
          if (!disposed) setFix({place, lat: coords.latitude, lng: coords.longitude});
        }, () => setFix(null), {maximumAge:60000});
      } catch {
        // Retain the saved location if the browser cannot provide a live fix.
      }
    }
    follow();
    return () => {
      disposed = true;
      if (id !== undefined) navigator.geolocation.clearWatch(id);
    };
  }, [place]);
  return fix && fix.place === place ? fix : place;
}

export function useQibla(place) {
  const location = usePosition(place);
  const bearing = location ? calculateQibla(location.lat,location.lng) : 0;
  const {deviceHeading,status,needsCalibration,enableCompass} = useCompass(!!location);
  const live = deviceHeading !== null && status === "active";
  const delta = directionDelta(bearing, live ? deviceHeading : 0);
  const instruction = Math.abs(delta) < 4 ? "Facing Qibla" :
    "Turn "+Math.round(Math.abs(delta))+"° "+(delta > 0 ? "right" : "left");
  const action = status === "needsPermission" ? "Enable compass" :
    status==="waiting" ? "Reconnect compass" :
    ["denied","unavailable"].includes(status) ? "Retry compass" : null;
  const message = {
    checking: "Checking compass…", unsupported: "North-up view", insecure: "Live compass requires HTTPS",
    waiting:"Waiting for a heading · move your phone", unavailable: "No heading available", denied: "Compass access blocked", needsPermission: "North-up view"
  }[status];
  return {bearing,location,deviceHeading,live,instruction,needsCalibration,enableCompass,action,message};
}
