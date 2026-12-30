# Safw Quran tools

The Quran home page keeps Recitation practice, Planner and Offline Quran. The four study guides open from Learn the Quran. Old study links return to the Quran home page. Historical account data remains untouched. Planner uses the existing practice sync service. No new schema or credentials are required.

## Reader and sources

Roman Urdu is available from Reading settings → Translation → Roman Urdu and through Offline Quran. It is [Abul Ala Maududi, Quran Foundation translation 831](https://quran.com/al-fatihah?translations=831), a left-to-right translation. The previous standalone Roman Urdu and tracing views have been retired. Their links return to the Quran index.

## Content and limits

The registered Quran Foundation source supplies chapter boundaries, verses, offline base text and the word index. The two supplied text editions are reflowed into chapters with page references and kept separate from the Quran Foundation text. The scanned workbook and Tajweed manual are read locally from a reader’s own copy. No PDF files or private recordings are shipped in the app.

| Guide | Digital source and scope |
| --- | --- |
| [Top 600 words](https://drive.google.com/file/d/1KwUdOMROCSd4l91aQ7mcI18KoRXwXmUg/view) | The personal edition indexes original entries 1–24 on pages 7–30 and two entries per page on 31–318. Figures of 4.35% and 81.64% belong to that edition. The separate Safw index uses ranked written forms from 77,429 word records. The index keeps one attested meaning from edition 59 and the corresponding verse and position. Each page has a transliteration, English gloss, occurrence count, cumulative coverage and highlighted example with full Saheeh International and Roman Urdu ayahs. Stem tags come from the [Quranic Arabic Corpus v0.4](https://corpus.quran.com/documentation/tagset.jsp). See the [source notices](../../frontend/public/quran-grammar-notice.txt). Ranking, examples and design are Safw’s own. There is no inferred word-level Roman Urdu gloss. |
| [Tajweed](https://drive.google.com/file/d/13OC_BQ_OsFwO-ADygsnSrJ2RblHh7E_1/view) | The player uses word-specific annotations and recordings from Quran Foundation. The source manual has 126 pages. The rule explorer follows Quran.com annotations. The guide supports 17 tag types. The checked snapshot has malformed markup at 32:3. The guide omits malformed examples and the reader remains independent. |
| [Sciences of the Quran](https://drive.google.com/file/d/17u60HuO6Glq4iwJ9T7HX8wN6WuwRfocv/view) | All 59 supplied pages and a study companion with six chapters. |
| [Stories of the Quran](https://drive.google.com/file/d/1V7JP8RzWwlopt6aSxUM7d0Rx7-afexNF/view) | All 110 supplied pages with 19 stories plus front matter and a separate study companion. The introductions and questions are study aids. The Arabic, English and Roman Urdu passages come from Quran Foundation. Each story links to one of its ayahs for focused listening. |

The offline manager verifies downloaded text and stores editions in IndexedDB. Open and bookmark the offline reader before disconnecting. Download each script and translation combination you want to use. The reader loads saved page fonts from Cache Storage and falls back to verified Naskh text if a font is missing or damaged. Audio, footnotes, speech services and the guides require connectivity. Browser storage can be evicted.

## Recitation practice

Hold the microphone for 550 milliseconds to start and tap to stop. Speech, replay, correction and display controls are in Practice settings. The practice reader displays one of 604 pages at a time. It validates the returned range, positions and line metadata and preloads the next page. A missing page stops automatic navigation. A swipe or a jump stops the microphone. Users can hide words, reveal hints, pick a starting word, change script, find a repeated phrase or play the reference ayah. Similar phrases use an exact three-word sequence within an ayah. This does not identify every similar passage.

The default live option uses browser speech recognition where available. The browser may process speech remotely. Local mode requires browser support and an Arabic speech pack. Manual practice works without a microphone. Signed-in users can explicitly send a previewed short recording through Safw to Groq. The old find route redirects to the Quran index. Normal Quran search remains available.

Only provider words appear in the Mushaf. Interim speech can temporarily reveal a matching prefix. Final segments require sufficient confidence and alignment. The first difference stops listening at the expected word. Only an exact prefix advances. Unconfirmed differences stay unscored. Reference word audio uses the audio URL on the source word. The full ayah is available if the provider has no word recording. Review shows the recognizer's reading separately and lets the reader dismiss false positives. This does not evaluate pronunciation, vowels or Tajweed.

Practice bookmarks, recent verse keys and preferences stay in local browser storage scoped by account or guest. Optional history stores at most 200 review references and issue types with timestamps. No transcript or recording is stored in history. Live replay is opt-in for each listening period, limited to two minutes. Replay uses the full audio, with no estimated word timestamps. The app retains up to three temporary audio URLs and revokes them when leaving practice. A browser can decline microphone access or simultaneous speech and recording.

## Reproducible checks

Run npm run lint, npm test and npm run build in frontend. To rebuild the frequency index, run python scripts/quran-words.py with four arguments in order, the local paths to quran_core.db, word_by_word_translations.db (59), the by-*.json chapter snapshot directory and the original Quranic Arabic Corpus v0.4 morphology file. Run python scripts/quran-repeated.py with the same quran_core.db path to rebuild the phrase index. Keep provider databases and raw snapshots outside Git.

For the optional full guide check, point SAFW_GUIDE_SNAPSHOTS at a local directory with the Quran.com API v4 quran responses named translations-ID.json, verses-code_v2.json, verses-indopak.json and verses-uthmani_tajweed.json. Include verse_key, page_number, v2_page and resource_id fields. The test checks address coverage, nonempty rendered translations, page coverage, annotation handling. Set SAFW_PRACTICE_PAGES to the directory of 114 chapter arrays named 1.json through 114.json with page and word fields. This checks all 604 page boundaries, 77,429 positions, alignment with exact source tokens and every workbook reference. These are structural checks. They do not certify editorial accuracy.
