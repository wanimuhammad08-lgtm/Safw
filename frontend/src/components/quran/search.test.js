import { digits, matchesChapter, destination } from "./search";

const first={number:1,name:"ٱلْفَاتِحَةِ",englishName:"Al-Fatihah",englishNameTranslation:"The Opener",numberOfAyahs:7};
const chapters=[first,{number:2,englishName:"Al-Baqarah",numberOfAyahs:286}];

test("search matches Arabic without harakat and common spelling separators",()=>{
  for (const text of ["الفاتحة","ٱلْفَاتِحَةِ","Al Fatihah","alfatihah","Opener","١"]) expect(matchesChapter(first,text)).toBe(true);
  expect(matchesChapter(first,"2:255")).toBe(false);
  expect(first.name).toBe("ٱلْفَاتِحَةِ");
  expect(digits("۰۱۲۳۴۵۶۷۸۹")).toBe("0123456789");
});

test("both navigators validate references and printed ranges before opening",()=>{
  for(const text of ["٢:٢٥٥"," 2 : 255 ","۲:۲۵۵"]) expect(destination(text,chapters)?.url).toBe("/quran/2#ayah=255");
  for(const text of ["1:8","2:287","2:0","0:1","115:1","page 605","Juz 31","Hizb 61"]) expect(destination(text,chapters)?.error).toBeTruthy();
  expect(destination("1:1",[{number:1}]).error).toBeTruthy();
  expect(destination("Page ٦٠٤",chapters).url).toBe("/quran/page/604");
  expect(destination("Juz30",chapters).url).toBe("/quran/juz/30");
  expect(destination("Hizb 1",chapters).url).toBe("/quran/hizb/1");
  expect(destination("mercy",chapters)).toBeNull();
});
