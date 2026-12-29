# Safw Quran · Study tools

Phase 2 is implemented locally at [Quran → Study tools](http://127.0.0.1:4181/quran/learn). Phase 1 remains deployed. No additional database migration is required for this phase.

| Tool | Scope and evidence |
| --- | --- |
| Offline Quran | All 114 surahs in Uthmani Arabic, with optional Saheeh International, edition 20. The standalone reader intentionally omits translation footnotes and audio. Bookmark the offline reader after downloading. Clearing browser data removes the local copies. |
| Topics | The Quran Foundation subject index returned 295 headings. Each topic displays its named authority and links to the start of the referenced passage in Safw. The heading list and sample topic were checked. Individual editorial judgments were not independently reviewed. |
| Dictionary | Search by Imla’i spelling or open a word from word study. The search can match diacritics exactly. All 77,429 words in this snapshot matched one English gloss from edition 59 by word ID, verse key and position. Ambiguous matches show as unavailable. This is a concordance with contextual meanings. Root and grammar analysis are outside its coverage. |
| Similar passages | Four starter pairs selected by Safw. Each pair must share a Quran Foundation subject heading and both complete verses must come from the validated Arabic snapshot. All eight passages matched. Readers can hide or reveal a verse, open the source topic or continue to the next pair. These are practice selections without a separate scholarly endorsement. |

## Content and storage

The approved registry key is [quran-foundation](../../backend/sql/001_source_registry.sql). The backend uses [Content Sync snapshots](https://api-docs.quran.foundation/docs/tutorials/content-sync/offline-cache-patterns/) and the [related verses index](https://api-docs.quran.foundation/docs/sdk/javascript/related-verses/). Credentials stay on the server. Snapshots are parsed into temporary SQLite tables by a single writer per process. The cache revalidates after 24 hours. A live translation snapshot returned an ETag and conditional revalidation successfully reused the existing file. Cold starts need network access and temporary disk space.

The browser verifies byte lengths, SHA-256, edition, chapter, verse count and verse keys before storing public data in IndexedDB and before rendering it. The service worker handles a short allowlist under /offline/ only. It never caches account requests. Newly downloaded surahs check for updates when opened online or when connectivity returns. A running browser cannot learn of a source withdrawal while disconnected.

## Verification

- The full backend download check compared both Arabic-only and bilingual responses with the provider snapshots. All 6,236 keys and raw texts matched in each edition. Each download used 12 batches and each surah passed its manifest check. Structural and text comparisons cannot independently certify interpretation.
- The browser saved the full bilingual library, opened An-Nas and verified a separate Arabic-only copy. With the preview web server disconnected, Al-Fatihah reopened at 1280 and 360 pixels with seven Arabic and seven English paragraphs. The phone view also passed the size adjustment check.
- Mobile and desktop checks covered topic search, passage links, word lookups, pair navigation, reveal and the online reader destination. This was browser viewport testing on one computer. Real handset sensors, storage eviction and operating system background restrictions still need device testing.
- The frontend suite passed 187 tests in 30 files with the saved recitation audit enabled. The backend passed 25 tests including isolated local database checks. ESLint and production bundle checks passed. Initial JavaScript measured 545,327 bytes raw and 161,547 bytes gzip in the preview build. Four FastAPI lifecycle deprecation warnings and a Vite chunk size advisory remain.
