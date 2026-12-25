import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import Hadith from "@/pages/Hadith";
import { hadith } from "@/lib/api";
import { gradeLabel, href, linkTo, preferences, SETTINGS, searchParams, sourceGrades } from "./reader";

jest.mock("@/lib/api", () => ({
  hadith: { books: jest.fn(), chapters: jest.fn(), chapter: jest.fn(), detail: jest.fn() },
}));
jest.mock("@/lib/analytics", () => ({ trackEvent: jest.fn() }));
jest.mock("@/lib/bookmarks", () => ({
  useBookmarks: () => ({ isBookmarked: () => false, toggle: jest.fn() }),
}));

const collection = {
  slug: "abudawud",
  name: "Sunan Abi Dawud",
  name_ar: "سنن أبي داود",
  source: "sunnah-api",
  book_count: 43,
};
const volume = {
  number: "8",
  first: 1416,
  last: 1555,
  count: 140,
  title: "Prayer (Kitab Al-Salat): Detailed Injunctions about Witr",
  title_ar: "كتاب الوتر",
};
// Reference metadata only. The live corpus audit checks the actual texts and grades.
const record = {
  id: "abudawud-1416",
  collection: collection.slug,
  collection_name: collection.name,
  source: collection.source,
  book_number: "8",
  standard_number: "1416",
  position: 1,
  english: "",
  arabic: "",
  grades: [],
  source_url: "https://sunnah.com/abudawud:1416",
};
let root, host;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  hadith.books.mockResolvedValue({ books: [collection] });
  hadith.chapters.mockResolvedValue({ chapters: [volume] });
  hadith.chapter.mockResolvedValue({ results: [record], total: volume.count, sections: [] });
  hadith.detail.mockResolvedValue(record);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
  jest.clearAllMocks();
  jest.restoreAllMocks();
});
async function mount(path) {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Hadith />
      </MemoryRouter>,
    ),
  );
}
test("book links stay inside Safw and open at the beginning", async () => {
  await mount(href(collection.slug));
  const link = host.querySelector('[data-testid="hadith-chapter-8"]');
  expect(link.getAttribute("href")).toBe(linkTo(record));
  await act(async () => link.click());
  expect(hadith.chapter).toHaveBeenCalledWith("abudawud", "8", { page: 1, per_page: 25 });
  expect(host.querySelector("article h2").textContent).toBe("Sunan Abi Dawud 1416");
});
test("legacy links cannot override missing English or grade data", async () => {
  await mount("/hadith?book=abudawud&number=1416&eng=URL_OVERRIDE");
  expect(host.textContent).not.toContain("URL_OVERRIDE");
  expect(host.textContent).toContain("English translation unavailable");
  expect(host.querySelector(".english")).toBeNull();
  expect(host.querySelector(".grade")).toBeNull();
  expect(host.textContent).not.toContain("Grade not supplied");
  expect(gradeLabel({ grades: [] })).toBe("");
  expect(gradeLabel({ grades: [{ lang: "en", grade: " ", graded_by: " " }] })).toBe("");
  await act(async () => host.querySelector('[title="Source details"]').click());
  const panel = document.querySelector(".hadith-modal");
  expect(panel.querySelector(".step")).toBeNull();
  expect(panel.querySelector("a").href).toBe(record.source_url);
  expect(panel.textContent).not.toMatch(/grad/i);
});
test("formatting preserves both languages and the supplied grade and authority", async () => {
  // Opening excerpts and grading from the Sunnah.com API for Sunan Abi Dawud 1416.
  const english = "Narrated Ali ibn AbuTalib:\nThe Prophet (ﷺ) said:";
  const arabic = "حَدَّثَنَا إِبْرَاهِيمُ بْنُ مُوسَى، أَخْبَرَنَا عِيسَى،";
  const grades = [
    { lang: "en", grade: "Sahih", graded_by: "Al-Albani" },
    { lang: "ar", grade: "صحيح", graded_by: "الألباني" },
  ];
  hadith.chapter.mockResolvedValueOnce({
    results: [{ ...record, english, arabic, grades }],
    sections: [],
    total: 1,
  });
  await mount(linkTo(record));
  expect(host.querySelector(".english").textContent).toBe(english);
  expect(host.querySelector(".arabic").textContent).toBe(arabic);
  const grade = host.querySelector(".grade");
  expect(grade.textContent).toBe("Sahih (Al-Albani)");
  await act(async () => grade.click());
  expect([...document.querySelectorAll(".hadith-modal .step bdi")].map((node) => node.textContent))
    .toEqual(["Sahih", "Al-Albani", "صحيح", "الألباني"]);
});
test.each(["bukhari", "muslim"])("omits the generic label for %s without changing the source", (collection) => {
  const grades = [
    { lang: "en", grade: "Sahih", graded_by: null },
    { lang: "ar", grade: "صحيح", graded_by: "" },
  ];
  expect(sourceGrades({ collection, grades })).toEqual([]);
  expect(gradeLabel({ collection, grades })).toBe("");
  expect(grades).toHaveLength(2);
});
test("only reading settings expose the three persistent language choices", async () => {
  await mount(linkTo(record));
  expect(host.querySelector(".modes")).toBeNull();
  await act(async () => host.querySelector('[aria-label="Reading settings"]').click());
  const choices = [...document.querySelectorAll(".hadith-modal .modes button")];
  expect(choices.map((x) => x.textContent)).toEqual(["Both", "English", "Arabic"]);
  await act(async () => choices[2].click());
  expect(preferences().mode).toBe("Arabic");
  expect(host.querySelector("[data-mode]").dataset.mode).toBe("Arabic");
});
test("malformed preferences and mismatched records cannot replace a reference", async () => {
  localStorage.setItem(SETTINGS, JSON.stringify({ mode: "invalid", en: -2, ar: "40" }));
  expect(preferences()).toEqual({ mode: "Both", en: 15, ar: 23 });
  hadith.chapter.mockResolvedValueOnce({ results: [{ ...record, source: null }], sections: [], total: 1 });
  await mount(linkTo(record));
  expect(host.querySelector("article")).toBeNull();
  expect(host.textContent).toContain("Try again");
});
test("reference search handles collection names and Arabic digits", () => {
  expect(searchParams("Sunan Abi Dawud ١٤١٦", [collection])).toEqual({ book: "abudawud", q: "1416" });
});
