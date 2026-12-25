import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import AppSettings from "./AppSettings";
import PrayerTimes from "./PrayerTimes";
import TasbihCounter from "./TasbihCounter";
import { AuthenticityBadge } from "@/components/AuthenticityBadge";

let root, host;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
});
const render = page => act(() => root.render(<MemoryRouter>{page}</MemoryRouter>));

test("Settings only offers light appearance even with legacy preferences", () => {
  localStorage.setItem("safw-appearance", "dark");
  render(<AppSettings />);
  expect(host.textContent).toContain("Light");
  expect(host.textContent).not.toMatch(/Dark|System/);
});

test("Tasbih defaults to Mint and preserves the existing scene indices", () => {
  render(<TasbihCounter />);
  expect(host.querySelector("main").dataset.mint).toBe("true");
  localStorage.setItem("dg_tasbih_bg", "5");
  render(<TasbihCounter key="returning" />);
  expect(host.querySelector("main").dataset.mint).toBe("false");
});

test("Prayer methods live inside settings and the additional times use plain rows", () => {
  localStorage.setItem("dg_location", JSON.stringify({lat:12.9716,lng:77.5946,timezone:"Asia/Kolkata"}));
  render(<PrayerTimes />);
  const list = host.querySelector(".supplementary-times");
  expect(Array.from(list.querySelectorAll("dt"), el => el.textContent)).toEqual(["Suhur End","Iftar","Qiyam"]);
  expect(list.querySelector("svg")).toBeNull();
  expect(document.querySelector("select")).toBeNull();
  act(() => host.querySelector('[aria-label="Prayer settings"]').click());
  const selectors = document.querySelectorAll('[role="dialog"] select');
  expect(Array.from(selectors, el => el.getAttribute("aria-label"))).toEqual(["Calculation methods","Juristic methods"]);
  act(() => {
    selectors[1].value = "hanafi";
    selectors[1].dispatchEvent(new Event("change", {bubbles:true}));
  });
  expect(localStorage.getItem("dg_juristic")).toBe("hanafi");
});

test("an absent or unrecognized grade never becomes Sahih", () => {
  render(<AuthenticityBadge />);
  expect(host.textContent).toBe("");
  render(<AuthenticityBadge level="Hasan Sahih" />);
  expect(host.textContent).toBe("Hasan Sahih");
});
