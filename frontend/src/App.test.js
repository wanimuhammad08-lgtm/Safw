import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AIProvider, useAI } from "./context/AIContext";
import { ai } from "./lib/api";

jest.mock("./lib/api", () => ({ ai: { ask: jest.fn(), history: jest.fn(), clear: jest.fn() } }));
jest.mock("./context/AuthContext", () => ({ useAuth: () => ({ session: null }) }));

let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  jest.restoreAllMocks();
});

test("renders Safw brand", () => {
  act(() => root.render(<MemoryRouter><Layout /></MemoryRouter>));
  const brand = container.querySelector('[data-testid="brand-link"]');
  expect(brand.textContent).toBe("Safw");
  expect(brand.querySelector("img").getAttribute("src")).toBe("/safw-app.svg");
});

test("restores a guest answer after remount and clears it after confirmation", async () => {
  let chat;
  function Probe() {
    chat = useAI();
    return null;
  }
  const mount = key => act(async () => {
    root.render(<MemoryRouter key={key} initialEntries={["/ask"]}><AIProvider><Probe /></AIProvider></MemoryRouter>);
  });
  const record = { id: "test", question: "Test question", answer: "Test answer", history_saved: true };
  localStorage.setItem("deenguide:history-key", "a".repeat(64));
  ai.history.mockResolvedValueOnce({items: []}).mockResolvedValueOnce({items: [record]});
  ai.ask.mockResolvedValue(record);
  await mount("first");
  await act(async () => chat.ask(record.question));
  expect(chat.history[0].a).toEqual(record);
  await mount("reload");
  expect(chat.history).toEqual([{ q: record.question, a: record }]);
  expect(ai.ask.mock.calls[0][1]).toEqual(ai.history.mock.calls[1][0]);
  const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
  await act(async () => chat.clearHistory());
  expect(ai.clear).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  await act(async () => chat.clearHistory());
  expect(ai.clear).toHaveBeenCalledWith(ai.history.mock.calls[1][0]);
  expect(chat.history).toEqual([]);
});
