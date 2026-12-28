// Quran Foundation content/api/v4/verses/by_chapter, mushaf 19, 2026-12-26.
// The public v4 feed differs in ten layout records. Apply only on an exact
// match of the original mapping. Layout changes are independent of the Unicode word records.
// [verse, word ID, position, page, old glyphs, current glyphs, old line, current line]
const changes = [
  ["15:49", 48307, 1, 264, "\ufcc2\ufcc3", "\ufcc2 \ufcc3", 14, 14],
  ["22:38", 39788, 1, 336, "\ufccc\ufccd", "\ufccc \ufccd", 14, 14],
  ["29:33", 35694, 11, 400, "\ufc70", "\ufc70", 5, 6],
  ["2:181", 83893, 5, 27, "\ufcc3", "\ufcc3", 14, 15],
  ["36:52", 50061, 10, 443, "\ufcc2", "\ufcc2", 12, 13],
  ["40:77", 62997, 4, 475, "\ufcc9\ufcca", "\ufcc9", 14, 14],
  ["40:77", 62998, 5, 475, "\ufccb", "\ufcca\ufccb", 14, 14],
  ["53:26", 28829, 1, 526, "\ufcd4\ufcd5", "\ufcd4 \ufcd5", 14, 14],
  ["7:47", 46405, 1, 156, "\ufc81\ufc82", "\ufc81 \ufc82", 7, 7],
  ["8:6", 6124, 10, 177, "\ufc93", "\ufc93", 11, 12],
];
// Exact fallback records from Quran Foundation v4 verses/by_chapter,
// mushaf 19, word_fields=text_uthmani, 2026-12-28. Only applicable to
// these public v4 revisions. Never edit the full-verse text.
const wordRevisions = [
  ["11:13", 15424, 3, "افْتَرَاهُ ۖ", "ٱفْتَرَىٰهُ ۖ"],
  ["5:52", 50032, 12, "دَآئِرَ ةٌۭ ۚ", "دَآئِرَةٌۭ ۚ"],
  ["80:25", 28148, 1, "اَنَّا", "أَنَّا"],
];
export function pageWords(verse) {
  const matches = changes.filter(([key]) => key === verse.verse_key);
  const revision=wordRevisions.find(([key])=>key===verse.verse_key);
  if (!matches.length && !revision) return verse.words;
  return verse.words.map(word => {
    if (revision && word.id===revision[1] && word.position===revision[2] && word.text_uthmani===revision[3]) {
      return {...word,text_uthmani:revision[4]};
    }
    const change = matches.find(([,id,pos,page,code]) =>
      word.id === id && word.position === pos && word.v2_page === page && word.code_v2 === code);
    return change && word.line_number === change[6]
      ? {...word, code_v2:change[5], line_number:change[7]} : word;
  });
}
