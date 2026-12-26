import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import UserProfile from "./UserProfile";
import { supabase } from "../lib/supabase";
import { useAuth } from "@/context/AuthContext";

vi.mock("../lib/bookmarks", () => ({ useBookmarks: () => ({}) }));
vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../lib/supabase", () => ({ supabase: {auth: {signInWithOtp: vi.fn()}} }));

let root, host, signUp;
const click = name => act(async () => {
  [...host.querySelectorAll("button")].find(b => b.textContent.trim() === name).click();
});
function fill(name, value) {
  const el = host.querySelector("#" + name);
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", {bubbles:true}));
  });
}

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  signUp = vi.fn().mockResolvedValue({data:{session:null}});
  useAuth.mockReturnValue({signUp});
  supabase.auth.signInWithOtp.mockReset().mockResolvedValue({error:null});
  act(() => root.render(<MemoryRouter><UserProfile /></MemoryRouter>));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

test("only registration can create a new account through the email link", async () => {
  await click("Register");
  await click("Register with email link");
  expect(supabase.auth.signInWithOtp).not.toHaveBeenCalled();
  fill("email","example@example.invalid");
  await click("Register with email link");
  expect(supabase.auth.signInWithOtp).toHaveBeenCalledWith({
    email:"example@example.invalid",options:{shouldCreateUser:true}
  });
  expect(host.querySelector('[role="status"]').textContent).toContain("confirm your account");
  await click("Sign In");
  await click("Sign in with email link");
  expect(supabase.auth.signInWithOtp.mock.lastCall[0].options.shouldCreateUser).toBe(false);
});

test("password signup clears the password and waits for email verification", async () => {
  await click("Register");
  fill("email","example@example.invalid");
  fill("password","test-only-sample");
  await click("Create Account");
  expect(signUp).toHaveBeenCalledOnce();
  expect(host.querySelector("#password").value).toBe("");
  expect(host.querySelector('[role="status"]').textContent).toContain("confirm registration");
});

test("email throttling is visible and never claims success", async () => {
  supabase.auth.signInWithOtp.mockResolvedValue({error:{status:429}});
  fill("email","example@example.invalid");
  await click("Sign in with email link");
  expect(host.querySelector('[role="status"]').textContent).toContain("Too many email requests");
});
