import { ChevronDown } from "lucide-react";

// QCF Hafs V4 (COLRv1), default light palette. These colors apply to
// the printed glyphs only. Never infer recitation rules from plain Arabic.
const rules=[
  ["Silent letter","#a3a5a5"],["Natural madd (2)","#ce9e00"],
  ["Separated madd (2/4/6)","#ff7b00"],["Connected madd (4/5)","#f40000"],
  ["Necessary madd (6)","#b50000"],["Ghunnah / Ikhfa","#09b000"],
  ["Qalqalah","#2fadff"],["Tafkhim","#3f48e6"]
];

export function RuleLegend() {
  return <div className="qr-legend">
    {rules.map(([label,color])=><span key={label} style={{"--dot":color}}>{label}</span>)}
  </div>;
}

export function TajweedKey() {
  return <details className="qr-tajweed-key">
    <summary>Tajweed colors <ChevronDown/></summary>
    <RuleLegend/>
  </details>;
}
