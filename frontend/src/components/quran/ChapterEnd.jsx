import { Link } from "react-router-dom";
import { ArrowLeft, RotateCcw } from "lucide-react";

export default function ChapterEnd({chapter,chapters}) {
  const {number,englishName}=chapter;
  const previous=chapters[number-2]?.englishName;
  const next=chapters[number]?.englishName;
  return <nav className="qr-ending" aria-label="Chapter navigation">
    <div>
      <h2>End of Chapter</h2>
      {number<114 && <Link to={"/quran/"+(number+1)}>Next Surah: {next || number+1}</Link>}
      <Link to={"/quran/"+number+"#ayah=1&study=tafsir&edition=169"}>Tafsir of Surah {englishName}</Link>
    </div>
    <div className="qr-revisit">
      {number>1 && <Link to={"/quran/"+(number-1)}><ArrowLeft/>{previous || "Previous surah"}</Link>}
      <Link to={"/quran/"+number} onClick={()=>window.scrollTo({top:0,behavior:"instant"})}><RotateCcw/>Read again</Link>
    </div>
  </nav>;
}
