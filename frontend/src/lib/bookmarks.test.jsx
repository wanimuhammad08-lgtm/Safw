import { act } from "react";
import { createRoot } from "react-dom/client";
import { useBookmarks } from "./bookmarks";
import { syncBookmarks, snapshot, parseBookmarks, writeLocal } from "./syncBookmarks";
import { supabase } from "./supabase";

let user, root, bookmarks;
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ user }) }));
vi.mock("./supabase", () => ({ supabase: { from: vi.fn() } }));

function Probe() {
  bookmarks = useBookmarks();
  return null;
}

const show = id => {
  user = id ? { id } : null;
  act(() => root.render(<Probe />));
};

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  root = createRoot(document.createElement("div"));
  supabase.from.mockReset();
});
afterEach(() => act(() => root.unmount()));

test("switching accounts and signing out keeps each bookmark list separate", async () => {
  const upsert = vi.fn().mockResolvedValue({ error: null });
  supabase.from.mockReturnValue({ upsert });
  localStorage.setItem("deenguide:bookmarks:v1", JSON.stringify({ answers: [{ id: "legacy" }] }));
  show(null);
  expect(bookmarks.data.answers).toEqual([]);
  act(() => bookmarks.toggle("duas", { id: 12 }));
  show("first");
  expect(bookmarks.data.duas).toEqual([]);
  await act(async () => bookmarks.toggle("answers", { id: "private" }));
  show("second");
  expect(bookmarks.data.answers).toEqual([]);
  act(() => bookmarks.clearAll());
  show(null);
  expect(bookmarks.isBookmarked("duas", "12")).toBe(true);
  expect(bookmarks.data.answers).toEqual([]);
  show("first");
  expect(bookmarks.isBookmarked("answers", "private")).toBe(true);
  expect(upsert).toHaveBeenCalledTimes(1);
  expect(upsert.mock.calls[0][0]).toMatchObject({ user_id: "first", item_id: "private" });
});

test("a late download cannot overwrite the next account or a newer edit", async () => {
  let finish;
  const response = { data: [{ kind: "duas", item_id: "9", item_data: { id: 9 } }] };
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    range: vi.fn(() => new Promise(resolve => { finish = resolve; })),
  };
  supabase.from.mockReturnValue(query);
  const job = syncBookmarks("first");
  await Promise.resolve();
  writeLocal("first", { duas: [{ id: 11 }] });
  show("second");
  finish(response);
  await job;
  expect(bookmarks.data.duas).toEqual([]);
  expect(parseBookmarks(snapshot("first")).duas).toEqual([{ id: 11 }]);
  expect(query.eq).toHaveBeenCalledWith("user_id", "first");
  query.range.mockResolvedValue(response);
  await act(async () => syncBookmarks("first"));
  expect(bookmarks.data.duas).toEqual([]);
  show("first");
  expect(bookmarks.data.duas).toEqual([{ id: 9 }]);
});
