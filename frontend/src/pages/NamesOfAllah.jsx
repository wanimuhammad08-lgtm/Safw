import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { nameNotes } from "@/lib/nameNotes";
import NAMES_DETAILS from "@/lib/namesData";
import { quran } from "@/lib/api";

const normalize = s => s.toLowerCase().normalize("NFD").replace(/[\p{M}ـ\s-]/gu,"").replace(/ٱ/g,"ا");

function Passage({reference}) {
  const [,surah,ayah] = reference.match(/(\d+):(\d+)/) || [];
  const [verse, setVerse] = useState(undefined);
  useEffect(() => {
    if (!surah) return;
    let active = true;
    quran.surah(Number(surah),"en.sahih").then(data => {
      if (active) setVerse(data.ayahs.find(v => v.number === Number(ayah)));
    }).catch(() => { if (active) setVerse(null); }); // The reader link remains available when offline.
    return () => {active=false;};
  }, [surah,ayah]);
  if (!surah) return null;
  return <Link className="cream block p-4 text-sm leading-relaxed" to={"/quran/"+surah+"#ayah="+ayah}>
    <strong className="flex items-center justify-between text-primary">{reference}<ArrowRight size={16}/></strong>
    {verse?.translation ? <>
      <p className="mt-2">{verse.translation}</p><small className="text-muted-foreground">Saheeh International</small>
    </> : <p className="mt-1">{verse === undefined ? "Loading translation…" : "Open the Quran reader"}</p>}
  </Link>;
}

export default function NamesOfAllah() {
  const [query, search] = useState("");
  const [selected, select] = useState(null);
  const results = NAMES_DETAILS.filter(n => [n.ar,n.tr,n.en,String(n.num)].some(s => normalize(s).includes(normalize(query))));
  const index = results.indexOf(selected);
  return <div className="mx-auto max-w-5xl sf-names">
    <div className="page-heading flex-wrap">
      <h1>99 Names of Allah</h1>
      <label className="flex w-full items-center gap-3 rounded-xl border bg-card px-4 sm:w-72">
        <Search size={17}/><input aria-label="Search names" className="w-full bg-transparent py-3 text-sm"
          placeholder="Search by name or meaning" value={query} onChange={e => search(e.target.value)}/>
      </label>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {results.map(n => <button className="cream flex flex-col items-center px-2 pb-5 pt-3 text-center" key={n.num} onClick={() => select(n)}>
        <small className="ml-2 self-start font-medium text-muted-foreground">{n.num}</small>
        <span dir="rtl" lang="ar" className="font-naskh text-[clamp(24px,6vw,32px)] leading-[2] text-primary">{n.ar}</span>
        <strong className="text-[15px]">{n.tr}</strong>
        <span className="text-[13px] text-muted-foreground">{n.en}</span>
      </button>)}
    </div>
    {!results.length && <p>No matching names.</p>}
    <Dialog open={!!selected} onOpenChange={open => {if (!open) select(null);}}>
      {selected && <DialogContent className="max-h-[88dvh] overflow-y-auto rounded-2xl">
        <div className="text-center">
          <small>{selected.num} / 99</small>
          <p lang="ar" dir="rtl" className="font-naskh text-5xl leading-[2] text-primary">{selected.ar}</p>
          <DialogTitle className="text-xl">{selected.tr}</DialogTitle>
          <DialogDescription>{selected.en}</DialogDescription>
        </div>
        <div className="space-y-2 leading-relaxed">
          <h3 className="font-semibold text-primary">Meaning</h3>
          <p>{selected.desc}</p>
          <h3 className="pt-2 font-semibold text-primary">Reflection</h3>
          <p>{nameNotes[selected.num]}</p>
        </div>
        <h3 className="font-semibold">Related Quran passage</h3>
        {selected.quran.map(q => <Passage key={q.ref} reference={q.ref}/>)}
        <div className="flex justify-between text-sm">
          <button className="city disabled:opacity-40" disabled={index<=0} onClick={() => select(results[index-1])}><ChevronLeft size={15}/>Previous</button>
          <button className="city disabled:opacity-40" disabled={index>=results.length-1} onClick={() => select(results[index+1])}>Next<ChevronRight size={15}/></button>
        </div>
      </DialogContent>}
    </Dialog>
  </div>;
}
