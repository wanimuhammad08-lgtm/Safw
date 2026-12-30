# Quran Phase 4 · Recitation tools

[Open recitation tools](https://safw.vercel.app/quran/listen).

## After Salah

Enter consecutive words from one ayah. English uses Saheeh International edition 20. Arabic uses the Imla’i word index. Both use Quran Foundation Content Sync under the [registered provider](../../backend/sql/001_source_registry.sql). The comparison index folds punctuation, whitespace, Latin accents and Arabic vowel marks. Results show complete Uthmani ayahs and the matching English text when applicable. Footnote markers are omitted from search. The reader remains the destination for full notes. Search results are candidates. Safw does not auto-navigate or infer which passage a person heard.

The confirmed phrase travels in a POST body to Safw. The two cached indexes contain public source records only. A signed-in user can choose to record a short recollection. The recording remains in preview until Transcribe is pressed. That action sends the clip to Safw and Groq. The user reviews or edits the result before searching. No ambient listening is started by visiting the page.

## Follow my recitation

Select one to ten consecutive ayahs from one surah. Manual mode works without audio. The two speech choices depend on browser capability. On-device mode requires local Arabic support and never requests a network fallback. Browser mode may send speech to the browser vendor. Audio starts only through Start listening. Changing the range, leaving the page, backgrounding, reaching the end, a recognition error or the two-minute deadline ends the session.

This preview uses browser recognition and a local text matcher. It does not include the planned specialized streaming alignment service. A final phrase must match two or more consecutive tokens uniquely at the current cursor. The experimental threshold is 0.85 on the browser-reported confidence scale. This threshold has not been calibrated against recordings. Ambiguous phrases, low confidence and mismatches leave the cursor in place. Reposition manually if the browser splits a phrase or a repeated passage cannot be distinguished. No inferred word timings, pronunciation grades or Tajweed judgments are generated.

## Verification and release limits

- Both normalized indexes covered all 6,236 verse keys. The practice API returned 77,429 unique positive word identifiers with consecutive positions across all 114 surahs. This verifies structure against the provider snapshot. It cannot independently certify scholarship or speech recognition.
- The preview returned four ayahs for “in the name” and 1,567 distinct ayahs for الله. Checked that consecutive pages had no overlap. The dictionary counts individual occurrences, so its count is different.
- Preview widths included 320, 360, 375 and 1,366 pixels. Checked manual selection, starting again, disabled boundary controls and the 128 words of 2:282. Tested a 7:20–7:21 reading list, a timer and Home resume. The preview uses a local API and local guest data.
- Automated tests covered ambiguity, gaps, repeats, partial speech, missing confidence, denial, silence, timeout, end of range, page exit, clip review, cancellation, temporary download failures and the reading list. No physical microphone, accent evaluation or real phone test was performed in this pass. Live speech should remain experimental.
- 207 frontend tests and 28 scoped backend tests passed. ESLint, the build and bundle scan passed. Initial JavaScript measured 547,261 bytes and 162,277 bytes gzip. The Vite size advisory and four FastAPI deprecation warnings remain.
- See [Phase 3](PHASE-3.md) for account sync verification. Browser speech recognition remains experimental. A synthetic English WAV verified clip preview and transcription. A regression test covers the difference between spoken Allah and printed Allāh without editing the source.
