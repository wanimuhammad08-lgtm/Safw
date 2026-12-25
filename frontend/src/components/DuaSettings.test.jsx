import { act } from "react";
import { createRoot } from "react-dom/client";
import DuaSettings, { useDuaReading } from "./DuaSettings";
import { DuaCard } from "./DuaCard";

jest.mock("@/lib/bookmarks", () => ({
  useBookmarks: () => ({ isBookmarked: () => false, toggle: jest.fn() }),
}));

function Reader({ mobile = true }) {
  const { prefs, style, change } = useDuaReading();
  const fields = { arabic: "AR", translation: "EN", transliteration: "LATIN" };
  return <div style={style}>
    <DuaSettings prefs={prefs} change={change} />
    <DuaCard dua={{ ...fields, id: 1 }} mobile={mobile} prefs={prefs} />
    <DuaCard dua={{ ...fields, id: 2, translation: "" }} mobile={mobile} prefs={prefs} />
  </div>;
}

let host, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
});

const sizes = () => ["ar", "translation", "latin"].map((name) =>
  host.firstChild.style.getPropertyValue("--dua-" + name),
);
const click = async (label) => act(async () => {
  const button = [...document.querySelectorAll("button")].find(
    b => (b.getAttribute("aria-label") || b.textContent) === label,
  );
  button.click();
});

test("Dua reading sizes change independently, persist across topics, and reset together", async () => {
  await act(async () => root.render(<Reader key="library" />));
  expect(sizes()).toEqual(["23px", "16px", "15px"]);
  await click("Reading settings");
  await click("Smaller Arabic");
  await click("Larger Translation");
  await click("Larger Transliteration");
  await click("Done");
  await act(async () => root.render(<Reader key="topic" />));
  expect(sizes()).toEqual(["22px", "17px", "16px"]);
  await click("Reading settings");
  await click("Reset sizes");
  expect(sizes()).toEqual(["23px", "16px", "15px"]);
});

test("invalid and out-of-range saved sizes cannot break the reader", async () => {
  localStorage.setItem("safw:dua:reader:v1", JSON.stringify({ ar: 0, translation: 90, latin: "large" }));
  await act(async () => root.render(<Reader />));
  expect(sizes()).toEqual(["18px", "28px", "15px"]);
  await click("Reading settings");
  expect(document.querySelector('[aria-label="Smaller Arabic"]').disabled).toBe(true);
  expect(document.querySelector('[aria-label="Larger Translation"]').disabled).toBe(true);
});

test("mobile sections open independently per dua and keep their settings across topics", async () => {
  localStorage.setItem("safw:dua:reader:v1", JSON.stringify({ ar: 21 }));
  await act(async () => root.render(<Reader key="first" />));
  function check(translation, latin) {
    expect(host.querySelectorAll(".dua-arabic")).toHaveLength(2);
    expect(host.querySelectorAll("details[open] .dua-translation")).toHaveLength(translation);
    expect(host.querySelectorAll("details[open] .dua-latin")).toHaveLength(latin);
    expect(host.querySelectorAll("details")).toHaveLength(Math.max(translation, latin));
  }
  expect(host.querySelectorAll("details[open]")).toHaveLength(0);
  await act(async () => host.querySelector("summary").click());
  expect(host.querySelectorAll("details[open]")).toHaveLength(1);
  expect(host.querySelectorAll("details[open] .dua-section")).toHaveLength(2);
  expect(sizes()[0]).toBe("21px");
  await click("Reading settings");
  await click("Expand all on mobile");
  check(1, 2);
  await click("Show translation");
  check(0, 2);
  await click("Show transliteration");
  await click("Reset sizes");
  check(0, 0);
  await click("Done");
  await act(async () => root.render(<Reader key="next" />));
  check(0, 0);
  await click("Reading settings");
  await click("Show translation");
  check(1, 0);
  await click("Show transliteration");
  check(1, 2);
});

test("mobile entries keep Hadith action rows and one icon-only arrow below each Arabic passage", async () => {
  await act(async () => root.render(<Reader />));
  const entries = host.querySelectorAll("article.dua-entry");
  expect(entries).toHaveLength(2);
  for (const entry of entries) {
    expect(entry.querySelector(".row .labels .star + h2").textContent).toContain("Hisn al-Muslim");
    expect(entry.querySelectorAll(".row .actions > button.icon")).toHaveLength(3);
    expect(entry.querySelectorAll(".pair > .arabic[dir=rtl] + details:not([open]) > summary")).toHaveLength(1);
    const arrow = entry.querySelector("summary");
    expect(arrow.querySelectorAll("svg")).toHaveLength(1);
    expect(arrow.textContent).toBe("");
    expect(arrow.getAttribute("aria-label")).toMatch(/^Toggle /);
  }
});

test("desktop shows enabled details next to Arabic without a disclosure", async () => {
  await act(async () => root.render(<Reader mobile={false} />));
  expect(host.querySelector("summary")).toBeNull();
  expect(host.querySelectorAll(".pair > .english + .arabic")).toHaveLength(2);
  expect(host.querySelectorAll(".english .dua-translation")).toHaveLength(1);
  expect(host.querySelectorAll(".english .dua-latin")).toHaveLength(2);
  await click("Reading settings");
  await click("Show transliteration");
  expect(host.querySelectorAll(".pair.arabic-only")).toHaveLength(1);
  await click("Show translation");
  expect(host.querySelectorAll(".pair.arabic-only")).toHaveLength(2);
  await click("Done");
  await act(async () => root.render(<Reader mobile />));
  expect(host.querySelector("summary")).toBeNull();
});

test("evening variants follow their own language switches and the grade stays visible", async () => {
  const dua = { id: 1, arabic: "AR", translation: "EN", transliteration: "LAT",
    evening_translation: "EVENING EN", evening_transliteration: "EVENING LAT",
    grade: "Hasan", grade_authority: "authority", reference: "reference" };
  const render = async prefs => act(async () => root.render(<DuaCard dua={dua} prefs={prefs} mobile />));
  await render({ showTranslation: true, showTransliteration: true });
  expect(host.querySelector("footer strong").textContent).toBe("Hasan");
  await act(async () => host.querySelector("summary").click());
  expect(host.querySelectorAll(".dua-translation")).toHaveLength(2);
  expect(host.querySelectorAll(".dua-latin")).toHaveLength(2);
  await render({ showTransliteration: true });
  expect(host.textContent).not.toContain("EVENING EN");
  expect(host.textContent).toContain("EVENING LAT");
  await render({});
  expect(host.querySelector("summary")).toBeNull();
  expect(host.querySelector("footer strong").textContent).toBe("Hasan");
});
