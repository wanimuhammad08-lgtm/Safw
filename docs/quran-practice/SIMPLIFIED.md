# Safw Quran tools

The Quran home page keeps Recitation practice, Planner and Offline Quran. The digital workbook and Stories open directly from the Quran shortcuts or from All guides. Old study links return to the Quran home page. Historical account data remains untouched. Planner uses the existing practice sync service. No new schema or credentials are required.

## Reader and sources

Roman Urdu is available from Reading settings → Translation → Roman Urdu and through Offline Quran. It is [Abul Ala Maududi, Quran Foundation translation 831](https://quran.com/al-fatihah?translations=831), a left-to-right translation. The previous standalone Roman Urdu and tracing views have been retired. Their links return to the Quran index.

## Content and limits

The registered Quran Foundation source supplies chapter boundaries, verses and offline base text. The two books have separate publisher sources. The retired Sciences and Tajweed guide links return to the Quran home. Neither book requires a PDF or sign-in.

| Guide | Digital source and scope |
| --- | --- |
| [Top 600 words](https://drive.google.com/file/d/1KwUdOMROCSd4l91aQ7mcI18KoRXwXmUg/view) | Al Hidaya, 2025. The project owner confirmed permission for public redistribution. Pages 7–30 carry entries 1–24. Pages 31–318 carry two entries each. Selectable text covers 600 entries and 601 linked examples. Arabic examples use Quran Foundation words. The figures are those printed in this edition, including decreases at 29 and 174 and a repeated percentage at 545. Position in Safw uses the entry number. |
| [Stories of the Quran](https://drive.google.com/file/d/1V7JP8RzWwlopt6aSxUM7d0Rx7-afexNF/view) | Ibn Katheer, 19 continuous stories from printed pages 7–110. The title pages, translator and publisher notes, biography and repeated website footer are omitted. Eleven footnotes are grouped by story. Original page offsets support returning readers. Book references are reproduced as printed without separate report grading. |

### Word pronunciation

The speaker plays one word. [Quran.com word recordings](https://quran.com/en/product-updates/updated-word-by-word-recitation-feature) are streamed for 364 of the 600 lessons. The [recording map](../../frontend/src/components/quran/books/wordRecordings.json) stores the source surah, ayah and word position per lesson. This allows different endings for identical printed headwords. Some examples use a paused reading. The [audio audit](word-pronunciations.csv) lists each source word, URL and SHA-256 digest of the reviewed primary audio. The recording can come from a different ayah than the workbook example.

For 236 lessons without a confirmed matching recording, the speaker uses an explicitly labeled [isolated synthesized headword](../../frontend/src/components/quran/books/pronunciations.json). If a remote recording fails the reader can retry or explicitly choose synthesized speech. Local audio was rendered with [FastPitch and HiFi-GAN](https://huggingface.co/nipponjo/tts-arabic-onnx). The sounds and clip columns describe the local examples. A, I and U mark long vowels, a colon doubles the preceding consonant, and < indicates a glottal stop. See the [model inventory](https://github.com/nipponjo/tts_arabic/blob/main/tts_arabic/text/symbols.py). These are vocabulary aids. Audio review does not certify makharij or tajweed.

The workbook is a teaching aid. It is separate from the canonical Quran reader. The source PDF SHA-256 is 971dfb18ce5ef68515c9c1934f818df7530725e631df28e0ec1bf0966ff591f5. Each entry was compared with the scanned edition. See the [lesson audit](word-audit.csv) for the source pages and comparison results. The audit checks transcription and references. It is not a scholarly certification of translations. Entries 1, 2 and 107 quote the opening 12, 7 and 11 words of their examples. Entry 484 contains two examples.

Reviewed reference discrepancies include 78 (30:29), 90 (109:4), 219 (2:28), 290 (4:64), 409 (12:30), 418 (8:48), 489 (53:28) and 541 (21:91). At 336, the printed translations and reference match 2:245 but the Arabic belongs to 16:97. At 439 the printed Roman Urdu belongs to 18:35. The corrected examples use 2:245 and Quran Foundation translation 831 at 32:18, respectively. The English for 90 uses translation 20. The glosses at 405 and 588 follow the example at 20:64 and 71:25, respectively. The Roman Urdu in 188 ends mid-sentence and 412 appends unrelated text. Both use the credited Quran Foundation translation 831. These adjustments are confined to the workbook.

### How to read the lesson audit

The CSV covers all 600 lessons. Each lesson maps to one page or half-page of the original PDF. The Arabic examples were checked word by word against the 114-chapter Quran Foundation snapshot, including both examples in 484. The Arabic headwords and pronunciation labels were compared visually in page order. The workbook still supplies the frequency and coverage figures, even where a displayed form has been corrected.

The match columns count OCR outputs that agree with the final displayed field after removing punctuation, spacing, accents and case. These are repeated readings of the same printed source, with different crops and recognition settings. They are not independent translations. For 484 the automated English and Roman comparisons use the first example against a combined print block. A zero means the final field differs from every extraction, including intentional edits, publisher conflicts and misread glyphs. Those cases were inspected against the printed material. Changed fields compare the current reader with release 8a3ae1e.

Examples of editorial corrections include the negative particle at 43:59 (93), first-person wording at 38:32 (177), the oath at 56:75 (523), the noun at 19:2 (551), and passive plural wording at 22:22 (564). Where the workbook glosses an inflected or related form, the example remains a quotation of the referenced ayah. The two printed books are reading aids and do not replace the Quran Foundation source in the main reader.

The offline manager verifies downloaded text and stores editions in IndexedDB. Open and bookmark the offline reader before disconnecting. Download each script and translation combination you want to use. The reader loads saved page fonts from Cache Storage and falls back to verified Naskh text if a font is missing or damaged. Audio, footnotes, speech services and the guides require connectivity. Browser storage can be evicted.

## Recitation practice

Tap the microphone once to start and again to stop. A temporary transcript follows the latest words beneath the page. Speech, replay, correction and display controls are in Practice settings. The practice reader displays one of 604 pages at a time. It validates the returned range, positions and line metadata and preloads the next page. A missing page stops automatic navigation. A swipe or a jump stops the microphone. Users can hide words, reveal hints, pick a starting word, change script, find a repeated phrase or play the reference ayah. Similar phrases use an exact three-word sequence within an ayah. This does not identify every similar passage.

The default live option uses browser speech recognition where available. The browser may process speech remotely. Local mode requires browser support and an Arabic speech pack. Manual practice works without a microphone. Signed-in users can explicitly send a previewed short recording through Safw to Groq. The old find route redirects to the Quran index. Normal Quran search remains available.

Only provider words appear in the Mushaf. Browser drafts preview exact matches and can be revised. On an explicit pause or normal recognition end the last available draft is checked. Cancellation and navigation discard it. A final result with a low or missing confidence value can advance through matching words. A difference stops the reader at the first unmatched word and shows the expected word. Low-confidence, draft and unconfirmed differences stay out of scored history. The browser can mishear words. This does not evaluate pronunciation, vowels or Tajweed. The initial invocation and an optional unnumbered Bismillah earn no credit. The numbered ayah 1:1 is always checked. Opening letters and the preface can cross result boundaries.

[Quran Foundation Imla’i text](https://api.quran.com/api/v4/quran/verses/imlaei) supplies matching forms. In 60:1 and 71:2 a split vocative displaces the per-word Imla’i fields. Practice rejoins the vocative and splits the final pair only on the affected source shape. The displayed Uthmani text stays unchanged. CDN recordings use one-based spoken word positions, excluding pause marks. The provider audio_url field sometimes counts these marks, such as in 2:2 where the fifth URL plays the sixth word. Review data stays separate from Quran text.

Practice bookmarks, recent verse keys and preferences stay in local browser storage scoped by account or guest. Optional history stores at most 200 review references and issue types with timestamps. No transcript or recording is stored in history. Live replay is opt-in for each listening period, limited to two minutes. Replay uses the full audio, with no estimated word timestamps. The app retains up to three temporary audio URLs and revokes them when leaving practice. A browser can decline microphone access or simultaneous speech and recording.

## Reproducible checks

Run npm run lint, npm test and npm run build in frontend. Review edits to frontend/src/components/quran/books/words.json against the licensed edition. The optional full audit verifies every example against the Quran Foundation snapshot. Never replace Quran verse text with OCR. Run python scripts/quran-repeated.py with the same quran_core.db path to rebuild the phrase index. Keep provider databases and raw snapshots outside Git.

For the optional full guide check, point SAFW_GUIDE_SNAPSHOTS at a local directory with the Quran.com API v4 quran responses named translations-ID.json, verses-code_v2.json, verses-indopak.json and verses-uthmani_tajweed.json. Include verse_key, page_number, v2_page and resource_id fields. The test checks address coverage, nonempty rendered translations, page coverage, annotation handling. Set SAFW_PRACTICE_PAGES to the directory of 114 chapter arrays named 1.json through 114.json with page and word fields. This checks all 604 page boundaries, 77,429 positions, alignment with exact source tokens and the 30 letter openings. These are structural checks. They do not certify editorial accuracy.
