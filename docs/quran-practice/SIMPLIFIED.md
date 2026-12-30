# Safw Quran tools

The Quran home page keeps Planner, Offline Quran, Follow my recitation and Find a verse. The six study guides open from Learn the Quran. Old study links return to the Quran home page. Historical account data remains untouched. Planner uses the existing practice sync service. No new schema or credentials are required.

## Content and limits

The registered Quran Foundation source supplies chapter boundaries, verses, offline base text and the word index. The linked workbooks supply study topics and prompts. The app does not serve copies of the PDFs.

| Guide | Digital source and scope |
| --- | --- |
| [Top 600 words](https://drive.google.com/file/d/1KwUdOMROCSd4l91aQ7mcI18KoRXwXmUg/view) | Ranked written forms from 77,429 word records. The index keeps one attested meaning from edition 59 and the corresponding verse and position. Ranks can differ from the workbook. |
| [Roman Urdu](https://drive.google.com/file/d/1He4HVu48DxTKtt2dlZrpqs90YCHi9faf/view) | The separate [Abul Ala Maududi edition 831](https://quran.com/al-fatihah?translations=831) supplies searchable verse addresses and text. |
| [Trace the Quran](https://drive.google.com/file/d/1dVpDwJii7d3gbYvw-H3pI8grMcaegxDK/view) | Uthmani text from the selected verse with a local SVG practice surface. Changing the word clears ink. |
| [Tajweed](https://drive.google.com/file/d/13OC_BQ_OsFwO-ADygsnSrJ2RblHh7E_1/view) | The selected rule follows Quran.com annotations. The guide supports 17 tag types. The checked snapshot has malformed markup at 32:3. The guide omits malformed examples and the reader remains independent. |
| [Sciences of the Quran](https://drive.google.com/file/d/17u60HuO6Glq4iwJ9T7HX8wN6WuwRfocv/view) | Six chapter introductions and selected passages with reading questions. |
| [Stories of the Quran](https://drive.google.com/file/d/1V7JP8RzWwlopt6aSxUM7d0Rx7-afexNF/view) | Nineteen guided readings with references to the relevant book pages. The Arabic and English passages come from the Quran and Saheeh International. |

The offline manager verifies downloaded text and stores editions in IndexedDB. Open and bookmark the offline reader before disconnecting. Download each script and translation combination you want to use. The reader loads saved page fonts from Cache Storage and falls back to verified Naskh text if a font is missing or damaged. Audio, footnotes, speech services and the guides require connectivity. Browser storage can be evicted.

Speech matching operates on a chosen range of up to ten ayahs. The display reveals only matching source words. Browser speech services may receive audio, depending on the selected mode. Signed-in users can explicitly submit short clips for transcription through Safw and Groq. Find a verse searches consecutive words inside a single ayah. Repeated phrases may return multiple results. Recognition is experimental and cannot judge pronunciation or recitation quality.

## Reproducible checks

Run npm run lint, npm test and npm run build in frontend. To rebuild the frequency index, run python scripts/quran-words.py with the local paths to quran_core.db and word_by_word_translations.db. Keep provider databases and raw snapshots outside Git.

For the optional full guide check, point SAFW_GUIDE_SNAPSHOTS at a local directory with the Quran.com API v4 quran responses named translations-ID.json, verses-code_v2.json, verses-indopak.json and verses-uthmani_tajweed.json. Include verse_key, page_number, v2_page and resource_id fields. Include tracing.json with the rows returned by SELECT s,n,body FROM verses ORDER BY id from quran_core.db. The test checks address coverage, nonempty rendered translations, page coverage, annotation handling and lossless word grouping. These are structural checks. They do not certify editorial accuracy.
