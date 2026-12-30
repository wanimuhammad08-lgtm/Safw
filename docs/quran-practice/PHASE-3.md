# Quran Phase 3 · Connected study

[Open connected study](https://safw.vercel.app/quran/study). See also [recitation tools](PHASE-4.md).

## Using the tools

- **My Quran journey** starts under Study tools → Topics. Save a passage and choose an optional timer. The reading list stores references, completion state and the current ayah. Reopening checks the topic, source group and both verse boundaries before displaying a passage. A missing link pauses the step. Skipping and marking complete are separate actions. Home offers a resume link when there is an unfinished step. The session timer adds no reading minutes. In the integrated preview, tested two steps, the timer, Home resume, skip, completion, reopening at 7:21 within 7:20–7:21 and removing the test entries.

- **Scholar Desk** opens two translation or tafsir sources next to one another. On a phone, select a source tab. Use the verse controls together or unlink them. Each panel scrolls independently. Save desk records the sources, references and linked state. The note under a source belongs to that edition and ayah. Unsaved drafts last while switching sources within the open desk. Save before navigating away.
- **Quran Universe** follows one step at a time. Previous and next follow canonical ayah order. Related passages use the subject heading, references and text from the Quran Foundation related verses service. Compare opens Scholar Desk at the selected ayah. Browser Back retraces previous selections. The list depends on what the provider has indexed.
- **Safw Arabic** starts in the dictionary. Save a word and open the review link. Show context and reveal the meaning before rating recall. The browser stores a reference, provider ID, edition and digest. It fetches the approved word and verifies the position, spelling, context and gloss before each review. An altered, ambiguous or missing record blocks review. Vocabulary dates are independent of Hifz.
- **Memory insights** uses new Hifz ratings only. It keeps up to eight recent sessions per ayah within 90 days. Ratings spaced less than 30 minutes apart count as a single session. At least three sessions and either two word hints or two Hard or Again ratings are required. Undo restores the prior state. Dismiss hides a suggestion until the next rating. No microphone input, inferred pronunciation or assessment of religious practice contributes.

## Storage and release

The [study migration](../../supabase/migrations/20261230120000_safw_quran_study.sql) was applied via the Safw SQL editor. Reconcile its history before using CLI migrations. Owner-only row policies were checked, including the block on anonymous access. Study sync is on by default in production. Set REACT_APP_STUDY_SYNC_ENABLED=false to disable it at build time. Guest work stays local. Memory insights use the practice record.

Two independent browser origins running release builds used a temporary account against production Supabase. Checked desk selections, note edits and removals, vocabulary scheduling and removal, journey progress and completion, and dismissal of a memory insight from synthetic practice sessions. The two browser sessions shared one computer.

## Verification

- Local desktop and mobile layouts from 320 to 1366 pixels. Checked source tabs, linked and independent verse changes, restored desk state, saved note persistence and removal, a translation footnote, related references, returning via Back, a vocabulary review, removal and an empty memory history.
- Tested the known gap in Arabic Al-Sa’di at 16:64. The commentary panel showed an unavailable state and preserved the other edition. No substitute commentary was attributed to the missing source.
- The local PostgreSQL exercise verified owner writes and blocked anonymous access and unauthorized reads, updates and inserts. Unit tests covered revision conflict recovery, notes and removals, source identity, changed meanings, canonical adjacency for all 6,236 positions, and simulated session history.
- In the initial Phase 3 preview, 193 frontend tests and ESLint passed. The build passed with 545,741 bytes of initial JavaScript and 161,710 bytes gzip. The raw chunk warning remains under Safw’s limits. Browser sizes were emulated on a computer. The checks do not amount to an independent scholarly review of the catalogue or physical phone testing.
