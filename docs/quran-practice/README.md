# Safw Quran phase completion report

## Phase 1 · Daily practice

[Phase 1 is live](https://safw.vercel.app/quran/practice) on Vercel and Render at revision [3d7d65f](https://github.com/wanimuhammad08-lgtm/Safw/commit/3d7d65fd75b75d37dd316d7d62c6f34d5d80d3ce). The existing Quran, Hadith, Dua, Ask AI and More routes remain in place. Practice is a lazy-loaded Quran route.

| Feature | Where to use it | Behavior |
| --- | --- | --- |
| Hifz | Home or Quran → Hifz, or a verse menu → Practice verse | Choose a range, reciter and repetitions per ayah. Reveal a word or the full ayah. Full reveal continues through playback. The last ayah stays selected for rating. |
| Smart revision | Quran → Revision | Self-rated recall. Again schedules ten minutes later, Hard the next day and Good progresses through 2, 4, 7, 14 and 30 days. Undo the latest rating in the session or change the date in Revision. |
| Khatam planner | Quran → Planner | Uses the reader’s 604-page layout and calendar dates. Preview rest days and remaining ranges before accepting. Check off pages manually. A new schedule excludes completed pages. |
| Personal highlights | Verse by Verse → More options → Highlight | Choose a verse range, a named color and an optional collection. Find marks in Bookmarks → Personal highlights. Stored independently from the playback ink. |
| Reading progress | Home → Reading goal & history | Periods of 7, 30, 90 or 365 days. Uses recorded active time. Ayahs rated counts distinct currently rated ayahs by latest rating date. It is not a full event history. |
| Sleep timer | Recitation player → Playback options | 15, 30 or 60 minutes, or the end of the current selection. An armed timer prevents auto-advancing to another surah. Browsers can suspend background work. Playback checks the deadline on return. |

## Checks and results

- Frontend passed 186 tests in 29 files with the optional timing audit enabled. Frontend lint passed. The production bundle check measured 545,078 raw bytes and 161,448 gzip bytes for initial JavaScript. Vite flagged the raw chunk over 500 kB. Both project limits pass.
- The Quran provider, verse reader and voice search backend suites passed 17 tests. Four FastAPI lifecycle deprecation warnings remain. This run did not exercise a physical microphone.
- Browser checks used a separate guest origin and desktop and phone widths from 360 to 1366 pixels. Tested real Al-Fatihah playback, the selected gold and plum colors, matching tooltip samples, sleep countdown, tafsir, page navigation, rating and undo, a two-ayah highlight, removal, schedule previews, progress periods and the last ayah after a recording ends. No signed-in reading time was added.
- Compass tests simulated device headings, location watches, a delayed grant, double taps, permission denial, navigation, delayed orientation events and page restoration. The app remembers opt-in and listens again without prompting. Only a real heading activates the compass. Browser permission resets may still require a tap. Physical compass calibration remains untested.

## Scripture and sources

The audit used saved Quran Foundation and Quran.com responses plus focused live follow-ups. It checked identifiers, coverage, ordering, source matches and timing arithmetic. It cannot certify translation interpretation, scholarship, or every spoken syllable.

- All 114 surahs, 6,236 verse positions, 604 pages, 30 juz and 60 hizb passed range checks. The comparison included 83,665 word and end-marker records. IndoPak matched. Uthmani matched after ignoring outer whitespace in 110 records. No scripture was rewritten.
- The snapshot contained 161 translation resources. The two Foundation exports of edition 20 matched for all 6,236 keys. Live checks of 113 records in surahs 1, 2, 18 and 114 matched the saved Foundation text. The separate public edition had 1,681 raw differences and 89 differences after ignoring footnote IDs. Safw prioritizes Foundation text and identifies a public fallback in the reader.
- Of 1,234 missing standalone translation records, 958 are verified continuations of 494 groups in edition 1014. The other 276 in five editions remain unavailable. No substitute is presented under the selected author.
- Of 149,664 verse and tafsir combinations across 24 editions, 149,651 had coverage in the snapshot. A separate older Ibn Kathir export had 40 empty results. The live edition 169 endpoint returned all 40 with matching references. Quran.com returned 404 for all 13 remaining gaps. Quran Foundation returned 12 missing entries in edition 14 and an empty record at 16:64 in edition 91. Rechecking the updated backend returned 404 for all 13. The reader offers other editions explicitly.
- All 1,368 surah and reciter combinations were checked against stored media metadata. Of 74,832 verse and reciter pairs, 74,467 had full cue coverage, 356 partial coverage and 9 none. The automated audit checked 943,847 cue intervals and 2,503 player samples. No invalid cue positions or sampled tooltip mismatches were found. Missing timings are never interpolated. The optional SnapshotAudit test uses SAFW_AUDIT_DIR pointing to the private timing archive. No credentials, audio files or user records are included here.

[Word timing exceptions](audio-coverage.csv) · [Edition exceptions](edition-coverage.csv)

## Release and review boundary

Guest data stays in the current browser. Account practice uses a separate row per owner, revision checks and per-item merging. The [database migration](../../supabase/migrations/20261230110000_safw_quran_practice.sql) was applied once in Safw’s Supabase SQL editor. The table has row-level security enabled, an owner policy, no anonymous read access and no authenticated owner reassignment. The SQL editor did not create a CLI migration history entry. Reconcile the baseline before a future CLI migration. Simulated sync conflicts, stale deletes, sign-out during a request and JSON field ordering were tested.

Two separate browser origins running the production build used a temporary account against live Supabase. After refresh, the mobile client received the desktop repetition count and review date, and the desktop received a page marked complete on mobile. A highlight synced in one direction and its removal synced back. Both sessions signed out and the approved temporary user was deleted. Physical phone and second-machine testing remain open.

In Tajweed mode both widths showed near-black text (#111) for seven verse translations, 29 inline meanings and four footnotes. The Arabic font retained its rule colors. The deployed API returned 404 for all 13 known tafsir gaps, 200 for an available edition 169 entry and 200 for a translation request. Production health, all 18 Hadith collections and a search for “prayer” also responded.

The [Phase 2 verification report](PHASE-2.md) covers the live study tools. [Connected study](PHASE-3.md) and [recitation tools](PHASE-4.md) include the release checks for Phases 3 and 4.
