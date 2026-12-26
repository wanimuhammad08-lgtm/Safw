import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AdminDashboard from "./AdminDashboard";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "../lib/supabase";
import { trackEvent } from "../lib/analytics";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../lib/supabase", () => ({supabase:{rpc:vi.fn()}}));

let root, host;
const summary = {
  accounts:5, bookmarks:2, signed_in:1, saved:{duas:2}, events:{hadith_opened:3},
  days:[{day:"2026-01-01",events:3,signups:1}], hours:[{hour:0,events:3}]
};
const mount = () => act(async () => {
  root.render(<MemoryRouter initialEntries={["/admin"]}>
    <Routes>
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/more/profile" element={<p>Profile</p>} />
    </Routes>
  </MemoryRouter>);
});

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  root = createRoot(host);
  supabase.rpc.mockReset();
  useAuth.mockReturnValue({user:{id:"test"}});
});
afterEach(() => act(() => root.unmount()));

test("guests never request analytics",async () => {
  useAuth.mockReturnValue({user:null});
  await mount();
  expect(supabase.rpc).not.toHaveBeenCalled();
  expect(host.textContent).toBe("Profile");
});

test("role revocation clears previous counts when refreshed",async () => {
  supabase.rpc.mockResolvedValueOnce({data:summary}).mockResolvedValueOnce({error:{code:"42501"}});
  await mount();
  expect(supabase.rpc).toHaveBeenCalledWith("safw_admin_summary");
  expect(host.textContent).toContain("Verified accounts");
  await act(async () => [...host.querySelectorAll("button")].find(b=>b.textContent==="Sign-ups").click());
  expect(host.textContent).toContain("1 confirmed sign-ups");
  await act(async () => host.querySelector('[aria-label="Refresh analytics"]').click());
  expect(host.textContent).toBe("Profile");
});

test("a failed dashboard request never renders invented zero counts",async () => {
  supabase.rpc.mockRejectedValue(new Error("Offline"));
  await mount();
  expect(host.querySelector('[role="alert"]')).toBeTruthy();
  expect(host.textContent).not.toContain("Verified accounts");
});

test("only approved counters are submitted, without query or identity data",async () => {
  supabase.rpc.mockResolvedValue({error:null});
  await trackEvent("not_allowed");
  await trackEvent("hadith_search_hit", "ignored", {query:"sensitive text"});
  await trackEvent("hadith_search_hit");
  expect(supabase.rpc).toHaveBeenCalledTimes(1);
  expect(supabase.rpc).toHaveBeenCalledWith("safw_record_activity",{action_name:"hadith_search_hit"});
});
