import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { qurancom } from "../../lib/qurancom";
import { destination } from "./search";
import { plain } from "./reader";
import "./search.css";

export function QuranSearch({term,go,range,chapters,form="qr-navigation", home=false}) {
  const [query,submit]=useState("");
  const [page,select]=useState(1);
  const [data,set]=useState(null);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    set(null);
    if(!query) return;
    const ac=new AbortController();
    qurancom.search(query,page,ac.signal).then(result=>{
      if(!ac.signal.aborted) set(Array.isArray(result?.results)?result:false);
    }).catch(()=>{if(!ac.signal.aborted)set(false);});
    return ()=>ac.abort();
  },[query,page,attempt]);
  const target=destination(term,chapters);
  function run(){
    if(target) {
      if(target.error) toast.error(target.error);
      else if(target.type) range(target.type,target.number);
      else go(target.s,target.n);
      return;
    }
    select(1);submit(term.trim());retry(a=>a+1);
  }
  return <>
    <button className={home?"dg-textlink mt-3 text-sm":"qr-primary"} type="submit" form={form} disabled={!term.trim()} onClick={e=>{e.preventDefault();run();}}>
      {target?"Go to "+(target.label || term):"Search the Quran"}
    </button>
    {query && query===term.trim() && <div key={page} className={home?"sf-search-results":"qr-scroll qr-list"}>
      {data===null ? <p role="status">Searching…</p> : !data ? <p role="alert">Search unavailable. Try again.</p> : <>
        <p role="status">{data.total_results} results · Quran Foundation</p>
        {data.results.map(r=>{
          const result=destination(r.verse_key || "",chapters);
          if(!result?.s) return null;
          const {s,n}=result;
          const t=r.translations?.find(item=>item.name && item.text);
          return <button className="qr-saved-item" key={r.verse_key} onClick={()=>go(s,n)}>
            <span><b>{chapters[s-1]?.englishName} · {r.verse_key}</b>
              <span dir="rtl" lang="ar">{plain(r.text)}</span>
              {t && <small dir="auto">{plain(t.text)} — {t.name}</small>}
            </span><ChevronRight/>
          </button>;
        })}
        {data.total_pages>1 && <div className="qr-flex qr-bottom">
          <button disabled={page<=1} onClick={()=>select(page-1)}>Previous</button>
          <small>{page} / {data.total_pages}</small>
          <button disabled={page>=data.total_pages} onClick={()=>select(page+1)}>Next</button>
        </div>}
      </>}
    </div>}
  </>;
}
