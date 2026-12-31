import {Link} from "react-router-dom";
import "./shelf.css";

export const guides=[
  ["Top 600 words","words","600 words","Arabic, English and Roman Urdu"],
  ["Stories of the Quran","stories","Stories","19 stories from Ibn Katheer"]
];
const tools=[
  ["Recitation practice","follow","Recite","listen"],
  ["Quran planner","planner","Planner","practice"],
  ["Offline Quran","offline","Offline","learn"],
  ...guides.map(([name,key,short])=>[name,key,short,"learn"])
];

// A shared set of spot illustrations for the shortcuts and their destination pages.
const artwork={
  follow:<>
    <rect x="21" y="5" width="22" height="34" rx="11" fill="#156b5e"/>
    <path d="M27 8a11 11 0 0 1 16 10v10a11 11 0 0 1-16 10z" fill="#228371"/>
    <path d="M13 27a19 19 0 0 0 38 0M32 46v10m-10 1h20" fill="none" stroke="#0b4b40" strokeWidth="4"/>
    <path d="M22 18h6m-6 6h6m8-6h6m-6 6h6" stroke="#bde7d0" strokeWidth="3"/>
    <path d="M6 18v6m4-10v6m44-5v6m4-4v8" stroke="#c58b39" strokeWidth="3"/>
  </>,
  planner:<>
    <rect x="7" y="11" width="50" height="45" rx="8" fill="#106050"/>
    <path d="M7 23h50v22a8 8 0 0 1-8 8H15a8 8 0 0 1-8-8z" fill="#a8d8c7"/>
    <path d="M19 7v9m26-9v9" stroke="#c18836" strokeWidth="5"/>
    <path d="M17 32h3m8 0h3m8 0h3m-25 9h3m8 0h3" stroke="#246b60" strokeWidth="4"/>
    <circle cx="48" cy="47" r="13" fill="#f3d194"/>
    <path d="m42 47 4 4 8-9" fill="none" stroke="#164e43" strokeWidth="3.5"/>
  </>,
  offline:<>
    <path d="M10 11q0-5 5-5h33a5 5 0 0 1 5 5v41H16q-6 0-6-6z" fill="#0f574c"/>
    <path d="M17 6h30a5 5 0 0 1 5 5v34H17z" fill="#318677"/>
    <path d="M16 45h35v11H16q-10-5 0-11" fill="#f5e3ba"/>
    <path d="M16 50h27" stroke="#d7bc89" strokeWidth="2"/>
    <path d="M25 29a13 13 0 0 1 13-13 11 11 0 1 0 5 16q-7 8-18-3" fill="#ffe2a1"/>
    <circle cx="48" cy="47" r="14" fill="#0c4c43"/>
    <path d="M48 39v14m-6-5 6 6 6-6" stroke="#fffdf7" strokeWidth="3" fill="none"/>
  </>,
  words:<>
    <rect x="7" y="10" width="35" height="45" rx="5" transform="rotate(-12 24 32)" fill="#d2a050"/>
    <rect x="13" y="9" width="36" height="47" rx="5" fill="#f5dfad"/>
    <g transform="rotate(10 38 32)">
      <rect x="19" y="7" width="37" height="49" rx="5" fill="#196859"/>
      <path d="M26 45h22m-22 5h13" stroke="#9cd3bc" strokeWidth="2.5"/>
      <path d="M44 19c-7-4-15 6-6 9m8-3c-19 7-15 17 0 13" fill="none" stroke="#fff4d4" strokeWidth="3.5"/>
    </g>
  </>,
  stories:<>
    <path d="M3 18q13-3 29 6 16-9 29-6v36q-12-3-29 4-17-7-29-4z" fill="#10564b"/>
    <path d="M7 12q12-2 25 7v34Q19 45 7 48" fill="#aadaca"/>
    <path d="M57 12q-12-2-25 7v34q13-8 25-5" fill="#f4d9a5"/>
    <path d="M13 24q6-1 13 3m-13 5q6-1 13 3m-13 5q5-1 9 1" stroke="#37766c" strokeWidth="2.8" fill="none"/>
    <path d="M44 13v22l5-4 5 3V12z" fill="#b67532"/>
  </>
};
export function ToolArt({name}){
  return <svg className="sf-tool-art" aria-hidden="true" viewBox="0 0 64 64" strokeLinecap="round" strokeLinejoin="round">{artwork[name]}</svg>;
}
export default function PracticeLinks(){
  return <nav className="safw-shelf" aria-label="Quran tools">
    {tools.map(([label,key,short,path])=><Link key={key} aria-label={label} to={"/quran/"+path+"?tab="+key}>
      <ToolArt name={key}/><span>{label}</span><span>{short}</span>
    </Link>)}
  </nav>;
}
