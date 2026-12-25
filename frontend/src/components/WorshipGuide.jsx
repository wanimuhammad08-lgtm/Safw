import { Link } from "react-router-dom";
import { CircleHelp, Footprints, Heart, MoonStar, Droplets, HandHeart, NotebookPen, Lightbulb, ChevronDown, ArrowUpRight, Info } from "lucide-react";
import ToolPage from "./ToolPage";
import GuideArt from "./GuideArt";

// Source keys and edition metadata correspond to backend/sql/001_source_registry.sql.
// Paraphrases checked 2026-12-23 against the linked reports.
const narrators = {
  b1773:"Abu Hurayrah", b320:"Aisha", b1745:"Ibn Umar", b1746:"Wabra from Ibn Umar", b297:"Aisha", b304:"Abu Sa'id al-Khudri", b305:"Aisha", b306:"Aisha",
  b1524:"Ibn Abbas", b1549:"Ibn Umar", b1572:"Ibn Abbas", b1613:"Ibn Abbas",
  b1637:"Ibn Abbas", b1645:"Amr ibn Dinar from Ibn Umar", b1673:"Ibn Umar",
  b1691:"Ibn Umar", b1736:"Abdullah ibn Amr", b1751:"Salim from Ibn Umar",
  b1755:"Ibn Abbas", b1950:"Aisha", m332c:"Aisha", m335c:"Mu'adhah from Aisha",
  m373:"Aisha", m1218a:"Jabir ibn Abdullah", m1301a:"Ibn Umar", e65663:"Ibn Abbas"
};
const sources = {
  q:["quran-uthmani","Quran","King Fahd Complex · Medina Mushaf v2"],
  b:["bukhari-corpus","Sahih al-Bukhari","Sahih · Imam al-Bukhari · Darussalam / Al-Bugha"],
  m:["muslim-corpus","Sahih Muslim","Sahih · Imam Muslim · Darussalam / Abdul Baqi"],
  e:["hadeethenc","Abu Dawud 1985","Sahih · HadeethEnc Scholarly Committee · 2026 revision"]
};

function Reference({code}) {
  const key = code[0], number = code.slice(1);
  const [source,title,edition] = sources[key];
  const [surah,ayah] = number.split(":");
  const href = key==="e"?"https://hadeethenc.com/ar/browse/hadith/"+number:
    "https://sunnah.com/"+(key==="b"?"bukhari:":"muslim:")+number;
  return <li data-source={source}>
    {key==="q" ? <Link to={"/quran/"+surah+"#ayah="+ayah}>{title} {number}</Link> :
      <a href={href} target="_blank" rel="noreferrer">{title} {key!=="e" && number} · {narrators[code]} <ArrowUpRight size={14}/></a>}
    <small className="sf-hint">{edition}</small>
  </li>;
}

function References({refs}) {
  return <details className="guide-refs">
    <summary>Sources · {refs.length}<ChevronDown size={14}/></summary>
    <ul>{refs.map(code=><Reference key={code} code={code}/>)}</ul>
    <small className="sf-hint">Checked 23 December 2026</small>
  </details>;
}

function Talbiyah() {
  return <div className="talbiyah" data-source="bukhari-corpus">
    <p className="font-naskh" dir="rtl" lang="ar">لَبَّيْكَ اللّٰهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ</p>
    <details><summary>Talbiyah · Pronunciation and meaning <ChevronDown size={14}/></summary>
      <p>Labbaika Allāhumma labbaik. Labbaika lā sharīka laka labbaik. Inna l-ḥamda wa n-ni‘mata laka wa l-mulk. Lā sharīka lak.</p>
      <p>Here I am, O Allah, answering Your call. I answer You alone, without partner. All praise, blessings and sovereignty are Yours. You have no partner.</p>
      <a href="https://sunnah.com/bukhari:1549" target="_blank" rel="noreferrer">Sahih al-Bukhari 1549 · Ibn Umar</a>
    </details>
  </div>;
}

const tips = [
  [Droplets,"Warm water","A warm bath or shower may help you feel more comfortable."],
  [Footprints,"Gentle movement","Try a short walk if you feel up to it."],
  [MoonStar,"Rest well","Leave space for breaks and adjust your plans as needed."],
  [HandHeart,"Dua & dhikr","Set aside a quiet moment for remembrance or listening to Quran."],
  [NotebookPen,"Track your cycle","Note start and end dates privately to help explain your pattern."],
  [CircleHelp,"Ask for help","Speak to a clinician if pain affects your usual activities."]
];

function CareGrid(){
  return <>
    <h2>Your health & spiritual care</h2>
    <div className="care-grid">{tips.map(([Icon,title,text])=>
      <article key={title}><Icon size={18}/><h3>{title}</h3><p>{text}</p></article>)}</div>
    <p className="care-foot">Further reading · <a href="https://www.nhs.uk/conditions/period-pain/" target="_blank" rel="noreferrer">NHS guidance on period pain</a></p>
    <h2>Frequently asked questions</h2>
  </>;
}

function StepText({step}) {
  const {body,diagram,refs,talbiyah} = step;
  return <>
    {body.map((text,i)=>i===body.length-1 && step.tip ?
      <aside className="guide-tip" key={text}><Lightbulb size={15}/>{text}</aside> : <p key={text}>{text}</p>)}
    {talbiyah && <Talbiyah/>}
    {diagram && <details className="guide-diagram"><summary>{diagram==="hajj"?"View route overview":diagram==="sai"?"View Sa’i directions":"View Tawaf direction"}<ChevronDown size={14}/></summary>
      <GuideArt kind={diagram}/>
    </details>}
    <References refs={refs}/>
  </>;
}

export default function WorshipGuide({title,kind,intro,steps}) {
  const care = kind==="worship";
  const Icon = care ? Heart : Info;
  const eyebrow = {worship:"Women’s guide",umrah:"Minor pilgrimage",hajj:"Pilgrimage"}[kind];
  return <ToolPage title={title} eyebrow={eyebrow} className={"sf-guide guide-"+kind}>
    <div className="tool-note"><Icon size={17}/><p>{intro}</p></div>
    {care && <CareGrid/>}
    {steps.map((step,i)=>care ?
      <details className="guide-step faq" key={step.heading}>
        <summary>{step.heading}<ChevronDown size={17}/></summary>
        <StepText step={step}/>
      </details> :
      <section className="guide-step pilgrimage" key={step.heading}>
        <span className="step-number">{i+1}</span>
        <div><h2>{step.heading}</h2><small>{step.label}</small>
          <StepText step={step}/>
        </div>
      </section>)}
  </ToolPage>;
}
