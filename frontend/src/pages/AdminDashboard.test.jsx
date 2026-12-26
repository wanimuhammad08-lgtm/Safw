import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AdminDashboard from "./AdminDashboard";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "../lib/supabase";
import { trackEvent } from "../lib/analytics";
import { readSeries, reportCsv } from "../components/admin/reportData";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../lib/supabase", () => ({ supabase: { rpc: vi.fn() } }));

let root, host;
const summary = {
  series: Array.from({ length: 60 }, (_, i) => ({
    date: new Date(Date.UTC(2025, 11, 1 + i)).toISOString().slice(0, 10),
    quran: 2,
    hadith: 1,
    audio: i === 59 ? 3 : 0,
    duas: 0,
    accounts: i === 59 ? 1 : 0,
    empty: 0,
    searches: 0,
    signed: 1,
  })),
};
const authorized = () => supabase.rpc.mockResolvedValue({ data: summary });
const press = async (selector) =>
  act(async () => host.querySelector(selector).click());
const choose = async (value) =>
  act(async () => {
    const select = host.querySelector("select");
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
const mount = () =>
  act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/more/profile" element={<p>Profile</p>} />
        </Routes>
      </MemoryRouter>,
    );
  });

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  root = createRoot(host);
  supabase.rpc.mockReset();
  useAuth.mockReturnValue({ user: { id: "test" } });
});
afterEach(() => act(() => root.unmount()));

test("guests never request analytics", async () => {
  useAuth.mockReturnValue({ user: null });
  await mount();
  expect(supabase.rpc).not.toHaveBeenCalled();
  expect(host.textContent).toBe("Profile");
});

test("role revocation clears previous counts when refreshed", async () => {
  supabase.rpc
    .mockResolvedValueOnce({ data: summary })
    .mockResolvedValueOnce({ error: { code: "42501" } });
  await mount();
  expect(supabase.rpc).toHaveBeenCalledWith("safw_admin_summary");
  expect(host.textContent).toContain("Analytics overview");
  await act(async () =>
    host.querySelector('[aria-label="Refresh analytics"]').click(),
  );
  expect(host.textContent).toBe("Profile");
});

test("a failed dashboard request never renders invented zero counts", async () => {
  supabase.rpc.mockRejectedValue(new Error("Offline"));
  await mount();
  expect(host.querySelector('[role="alert"]')).toBeTruthy();
  expect(host.textContent).not.toContain("Analytics overview");
});

test("only approved counters are submitted, without query or identity data", async () => {
  supabase.rpc.mockResolvedValue({ error: null });
  await trackEvent("not_allowed");
  await trackEvent("hadith_search_hit", "ignored", { query: "sensitive text" });
  await trackEvent("hadith_search_hit");
  expect(supabase.rpc).toHaveBeenCalledTimes(1);
  expect(supabase.rpc).toHaveBeenCalledWith("safw_record_activity", {
    action_name: "hadith_search_hit",
  });
});

test("metrics, 7/14/30-day ranges, prior periods and chart controls use real daily rows", async () => {
  authorized();
  await mount();
  const eventTotal = () => host.querySelector(".metric strong").textContent;
  expect(eventTotal()).toBe("45");
  expect(host.textContent).toContain("No searches in this period");
  await choose("7");
  expect(eventTotal()).toBe("24");
  await choose("30");
  expect(eventTotal()).toBe("93");
  expect(host.textContent).toContain("Dec 31, 2025");
  await press(".metric:nth-child(2)");
  expect(host.querySelector(".trend h2").textContent).toBe("Verified sign-ups");
  await press('[aria-label="bar chart"]');
  expect(host.querySelectorAll(".graph rect")).toHaveLength(30);
  expect(host.querySelector(".graph path")).toBeTruthy();
  await press(".legends button");
  expect(host.querySelector(".graph path")).toBeNull();
  const slider = host.querySelector('[role="slider"]');
  await act(async () =>
    slider.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }),
    ),
  );
  expect(slider.getAttribute("aria-valuenow")).toBe("29");
  await press(".mixlist button");
  expect(host.querySelector(".ringwrap strong").textContent).toBe("60");
});

test("zero activity never produces invalid chart coordinates or success rates", async () => {
  supabase.rpc.mockResolvedValue({
    data: {
      series: summary.series.map((row) => ({
        ...row,
        quran: 0,
        hadith: 0,
        signed: 0,
        audio: 0,
        accounts: 0,
      })),
    },
  });
  await mount();
  expect(host.innerHTML).not.toMatch(/NaN|Infinity/);
  expect(host.querySelector(".quality b").textContent).toBe("—");
  expect(host.querySelector(".ringwrap strong").textContent).toBe("0");
});

test("download rechecks access and stops if authorization was revoked", async () => {
  supabase.rpc
    .mockResolvedValueOnce({ data: summary })
    .mockResolvedValueOnce({ error: { code: "42501" } });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  try {
    await mount();
    await press(".export");
    expect(host.textContent).toBe("Profile");
    expect(click).not.toHaveBeenCalled();
  } finally {
    click.mockRestore();
  }
});

test("export is limited to the selected dates and known numeric columns", async () => {
  const series = readSeries(
    summary.series.map((row) => ({
      ...row,
      email: "private",
      payload: "=unsafe",
    })),
  );
  const csv = reportCsv(series.slice(-7));
  expect(csv.split("\r\n")).toHaveLength(8);
  expect(csv).not.toMatch(/private|unsafe|payload|email/);
  expect(csv).toContain("2026-01-29,6,1,2,1,0,3,0,0,1");
  expect(() => readSeries(series.slice(1))).toThrow();
  for (const patch of [
    { date: "=unsafe" },
    { audio: -1 },
    { signed: 100 },
    { searches: "=unsafe" },
    { empty: 1 },
  ]) {
    expect(() =>
      readSeries([...series.slice(0, 59), { ...series[59], ...patch }]),
    ).toThrow();
  }
});

test("a successful export downloads the requested date range", async () => {
  authorized();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL() {
        return "blob:report";
      }
      static revokeObjectURL() {}
    },
  );
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  try {
    await mount();
    await choose("7");
    await press(".export");
    expect(click).toHaveBeenCalledOnce();
    expect(click.mock.instances[0].download).toBe(
      "Safw-analytics-2026-01-23-to-2026-01-29.csv",
    );
    expect(supabase.rpc).toHaveBeenCalledTimes(2);
  } finally {
    click.mockRestore();
    vi.unstubAllGlobals();
  }
});

test("a delayed download cannot complete after leaving the dashboard", async () => {
  let finish;
  const delay = new Promise((resolve) => { finish = resolve; });
  supabase.rpc.mockResolvedValueOnce({ data: summary }).mockReturnValueOnce(delay);
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  try {
    await mount();
    await press(".export");
    await act(async () => root.render(null));
    await act(async () => finish({ data: summary }));
    expect(click).not.toHaveBeenCalled();
  } finally {
    click.mockRestore();
  }
});
