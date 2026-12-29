import { act } from "react";
import { createRoot } from "react-dom/client";
import { readHeading, useQibla } from "./useCompass";

const city = {lat:12.9716,lng:77.5946};
const originalOrientation = window.DeviceOrientationEvent;
const originalGPS = navigator.geolocation;
const originalPermission = navigator.permissions;
let root, state;

function Probe({place}) {
  state = useQibla(place);
  return null;
}
function reading(values, type = "deviceorientation") {
  act(() => {window.dispatchEvent(Object.assign(new Event(type), values));});
}
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.removeItem("safw:compass");
  root = createRoot(document.createElement("div"));
  window.DeviceOrientationEvent = class {};
});
afterEach(() => {
  vi.useRealTimers();
  act(() => root.unmount());
  window.DeviceOrientationEvent = originalOrientation;
  Object.defineProperty(navigator,"geolocation",{configurable:true,value:originalGPS});
  Object.defineProperty(navigator,"permissions",{configurable:true,value:originalPermission});
});

test("slow sensor wakes after a restore without prompting or showing stale north",async()=>{
  vi.useFakeTimers();
  const ask=vi.fn().mockResolvedValue("granted");
  window.DeviceOrientationEvent.requestPermission=ask;
  act(()=>root.render(<Probe place={city}/>));
  await act(async()=>state.enableCompass());
  reading({webkitCompassHeading:180});
  expect(state.live).toBe(true);
  act(()=>root.render(null));
  act(()=>root.render(<Probe place={city}/>));
  act(()=>vi.advanceTimersByTime(4500));
  expect(state.action).toBeNull();
  expect(state.live).toBe(false);
  act(()=>vi.advanceTimersByTime(6000));
  expect(state.action).toBe("Reconnect compass");
  reading({webkitCompassHeading:90});
  expect(state.live).toBe(true);
  act(()=>window.dispatchEvent(Object.assign(new Event("pageshow"),{persisted:true})));
  expect(state.live).toBe(false);
  reading({webkitCompassHeading:270});
  expect(state.deviceHeading).toBe(270);
  expect(ask).toHaveBeenCalledTimes(1);
});

test("a double tap and page transition share one permission result",async()=>{
  let resolve;
  const ask=vi.fn(()=>new Promise(done=>{resolve=done;}));
  window.DeviceOrientationEvent.requestPermission=ask;
  act(()=>root.render(<Probe place={city}/>));
  const grant=state.enableCompass();
  const repeat=state.enableCompass();
  act(()=>root.render(<Probe key="new" place={city}/>));
  await act(async()=>{resolve("granted");await Promise.all([grant,repeat]);});
  reading({webkitCompassHeading:240});
  expect(state.live).toBe(true);
  expect(ask).toHaveBeenCalledTimes(1);
});

test("relative alpha cannot drive a bearing and a landscape screen changes the reference", () => {
  expect(readHeading({alpha:270})).toBeNull();
  expect(readHeading({alpha:null,absolute:true})).toBeNull();
  expect(readHeading({alpha:270,absolute:true})).toBe(90);
  expect(readHeading({webkitCompassHeading:300},90)).toBe(30);
});

test("an Android heading updates the turn, alignment and north crossing", () => {
  act(() => root.render(<Probe place={city}/>));
  reading({alpha:0,absolute:false});
  expect(state.live).toBe(false);
  reading({alpha:90},"deviceorientationabsolute");
  expect(state.instruction).toMatch(/right/);
  reading({alpha:71,absolute:true});
  expect(state.instruction).toBe("Facing Qibla");
  reading({alpha:40,absolute:true});
  expect(state.instruction).toMatch(/left/);
  reading({alpha:1,absolute:true});
  reading({alpha:359,absolute:true});
  expect(state.deviceHeading).toBe(361);
});

test("only explicitly selected device positions follow GPS and the watch is released",async () => {
  let send;
  const gps = {watchPosition: vi.fn(fn => {send=fn;return 42;}),clearWatch:vi.fn()};
  Object.defineProperty(navigator,"geolocation",{configurable:true,value:gps});
  Object.defineProperty(navigator,"permissions",{configurable:true,value:{query:async()=>({state:"granted"})}});
  await act(async () => root.render(<Probe place={city}/>));
  expect(gps.watchPosition).not.toHaveBeenCalled();
  const original = state.bearing;
  await act(async () => root.render(<Probe place={{...city,source:"device"}}/>));
  act(() => send({coords:{latitude:34.08,longitude:74.79}}));
  expect(state.bearing).not.toEqual(original);
  act(() => root.render(<Probe place={city}/>));
  expect(gps.clearWatch).toHaveBeenCalledWith(42);
  expect(state.bearing).toEqual(original);
});

test("a remembered compass tries listening without another permission request",()=>{
  localStorage.setItem("safw:compass","on");
  window.DeviceOrientationEvent.requestPermission=vi.fn();
  act(()=>root.render(<Probe place={city}/>));
  expect(state.action).toBeNull();
  expect(state.live).toBe(false);
  reading({webkitCompassHeading:180,webkitCompassAccuracy:5});
  expect(state.live).toBe(true);
  expect(window.DeviceOrientationEvent.requestPermission).not.toHaveBeenCalled();
});

test("iOS can grant compass access from Home after a denial", async () => {
  const request = vi.fn().mockResolvedValueOnce("denied").mockResolvedValueOnce("granted");
  window.DeviceOrientationEvent.requestPermission = request;
  act(() => root.render(<Probe place={city}/>));
  expect(request).not.toHaveBeenCalled();
  expect(state.action).toBe("Enable compass");
  await act(async () => state.enableCompass());
  expect(state.action).toBe("Retry compass");
  await act(async () => state.enableCompass());
  expect(request).toHaveBeenCalledWith(true);
  expect(localStorage.getItem("safw:compass")).toBe("on");
  reading({webkitCompassHeading:289,webkitCompassAccuracy:5});
  expect(state.instruction).toBe("Facing Qibla");
  reading({webkitCompassHeading:295,webkitCompassAccuracy:-1});
  expect(state.needsCalibration).toBe(true);
});

test("a rejected reconnect stops listening to previous headings",async()=>{
  window.DeviceOrientationEvent.requestPermission=vi.fn().mockResolvedValueOnce("granted").mockResolvedValueOnce("denied");
  act(()=>root.render(<Probe place={city}/>));
  await act(async()=>state.enableCompass());
  reading({webkitCompassHeading:42});
  expect(state.live).toBe(true);
  await act(async()=>state.enableCompass());
  reading({webkitCompassHeading:100});
  expect(state.live).toBe(false);
  expect(state.action).toBe("Retry compass");
});
