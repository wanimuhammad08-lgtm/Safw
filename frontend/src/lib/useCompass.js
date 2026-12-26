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
function rememberCompass(on) {
  sessionGrant = on;
  try {
    if (on) localStorage.setItem(compassKey, "on");
    else localStorage.removeItem(compassKey);
  } catch { /* Session only. */ }
}
function optedIn() {
  try { return sessionGrant || localStorage.getItem(compassKey) === "on"; }
  catch { return sessionGrant; }
}

function useCompass(enabled) {
  const [deviceHeading, setHeading] = useState(null);
  const [status, setStatus] = useState("checking");
  const [needsCalibration, setCalibration] = useState(false);
  const [attempt, setAttempt] = useState(0);

  async function enableCompass() {
    try {
      if (typeof window.DeviceOrientationEvent?.requestPermission === "function") {
        const permission = await window.DeviceOrientationEvent.requestPermission(true);
        if (permission !== "granted") {
          rememberCompass(false);
          setStatus("denied");
          return;
        }
        rememberCompass(true);
      }
      setAttempt(n => n + 1);
    } catch {
      setStatus("denied");
    }
  }

  useEffect(() => {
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
      setStatus("needsPermission");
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
    function listen() {
      stop();
      if (document.hidden) return;
      last = null;
      setHeading(null);
      setStatus("checking");
      window.addEventListener("deviceorientationabsolute", update);
      window.addEventListener("deviceorientation", update);
      timer = setTimeout(() => {
        setStatus(typeof orientation?.requestPermission === "function" ? "needsPermission" : "unavailable");
      }, 4000);
    }
    listen();
    document.addEventListener("visibilitychange", listen);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", listen);
    };
  }, [enabled, attempt]);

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
    ["denied","unavailable"].includes(status) ? "Retry compass" : null;
  const message = {
    checking: "Checking compass…", unsupported: "North-up view", insecure: "Live compass requires HTTPS",
    unavailable: "No heading available", denied: "Compass access blocked", needsPermission: "North-up view"
  }[status];
  return {bearing,location,deviceHeading,live,instruction,needsCalibration,enableCompass,action,message};
}
