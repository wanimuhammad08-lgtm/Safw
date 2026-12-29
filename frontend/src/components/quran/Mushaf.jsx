import { memo, useLayoutEffect, useRef } from "react";
import { Words } from "./Words";
import { arrangeLines, printedLayout } from "./lines";

// Measure the rendered page itself. A second hidden copy would duplicate
// ayah anchors and make playback and deep links target the wrong word.
function showLines(root) {
  const row = root.querySelector('[data-ayah-row="'+root.dataset.active+'"]');
  const words = row?.querySelectorAll("button");
  if (!words?.length) return;
  const top = words[0].getBoundingClientRect().top;
  const bottom = words[words.length-1].getBoundingClientRect().bottom;
  root.style.setProperty("--band-y", (top-root.getBoundingClientRect().top)+"px");
  root.style.setProperty("--band-height", (bottom-top)+"px");
}

// Batch all pages into a single read/write sequence before painting. Measuring
// after every page's style changes forces layout of the entire surah repeatedly.
const queue = new Set();
function schedule(job) {
  if (!queue.size) queueMicrotask(flush);
  queue.add(job);
}

function flush() {
  const jobs=[...queue].filter(job=>job.root.isConnected && job.root.clientWidth);
  queue.clear();
  for (const job of jobs) {
    job.width=job.root.clientWidth;
    job.size=job.prefs.size * Math.min(1,job.root.parentElement.clientWidth / 462);
  }
  for (const job of jobs) job.root.style.setProperty("--page-size",job.size+"px");
  for (const job of jobs) {
    const {width,size,printed,font}=job;
    const metrics=measure(job.tokens);
    // The first layout read can itself start a Unicode font download. Reading
    // document.fonts.ready before that point returns an already-settled promise.
    if (!font && document.fonts && !job.waiting) {
      job.waiting=true;
      document.fonts.ready.then(job.refit);
    }
    const layout=printed && printedLayout(metrics,width-2,size,font);
    job.gap=printed ? layout.gap : font ? 0 : size*.12;
    job.rows=printed ? layout.rows : arrangeLines(metrics,width-2,job.gap,false);
    job.layout=layout;
  }
  for (const {root,layout,rows} of jobs) {
    if (!layout) continue;
    root.style.setProperty("--page-size",layout.size+"px");
    root.style.setProperty("--page-step",layout.step+"px");
    root.style.height=(layout.step*rows.length)+"px";
  }
  // Rounding can differ for every shaped word after shrinking a line.
  for (const {layout,rows,tokens,size} of jobs) {
    if (!layout || layout.size===size) continue;
    const actual=measure(tokens);
    for (const row of rows) {
      row.width=actual.slice(row.start,row.start+row.count).reduce((n,w)=>n+w.width,0);
    }
  }
  for (const {width,size,rows,tokens,center,gap} of jobs) {
    const available=width-2;
    for (const {start,count,width:used} of rows) {
      const space=count>1 ? Math.max(0,(available-used)/(count-1)) : 0;
      const justify=!center && used>available*.6 && space<size*.72;
      for (let i=start;i<start+count;i++) {
        const last=i===start+count-1;
        tokens[i].style.marginInlineEnd=(last?0:justify?space:gap)+"px";
        tokens[i].classList.toggle("qr-cut",last && i<tokens.length-1);
      }
    }
  }
  for (const {root} of jobs) if (root.dataset.active) showLines(root);
}

function measure(tokens) {
  return tokens.map(el=>({
    line:Number(el.dataset.line),
    width:el.firstElementChild.getBoundingClientRect().width,
    end:el.firstElementChild.classList.contains("qr-end")
  }));
}

export default memo(function Mushaf({marks,list, prefs, font, page, single, active}) {
  const ref = useRef(null);
  const fitted = !prefs.meaning && !prefs.latin;
  const printed=fitted && prefs.mushafLines && !single && prefs.size<=32;
  useLayoutEffect(() => {
    const root = ref.current;
    const tokens = [...root.querySelectorAll("[data-line]")];
    // A font swap must not expose a one-line page between layout reads.
    // Only clear the previous fit when switching out of its layout mode.
    if (!printed) {
      root.style.removeProperty("--page-step");
      root.style.removeProperty("height");
    }
    if (!fitted) {
      for (const el of tokens) {
        el.style.removeProperty("margin-inline-end");
        el.classList.remove("qr-cut");
      }
      return;
    }
    if (!tokens.length) return;
    const job={root,tokens,prefs,font,center:page<3 || single,printed};
    let live=true;
    const fit=()=>{if(live) schedule(job);};
    job.refit=fit;
    fit();
    const observer = new ResizeObserver(()=>{if(job.width!==root.clientWidth) fit();});
    observer.observe(root);
    return () => {
      live=false;
      queue.delete(job);
      observer.disconnect();
    };
  }, [fitted, printed, list, prefs, font, page, single]);
  useLayoutEffect(()=>{
    if (active && fitted) showLines(ref.current);
  },[active, fitted]);
  return <div ref={ref} dir="rtl" data-printed={printed || undefined} data-active={active || undefined} className={"qr-mushaf " + (fitted ? "qr-fitted" : "")}
    style={{"--line-width": Math.min(740,prefs.size * 17.8) + "px"}}>
    {list.map(v => <span key={v.id} data-mark={marks?.[v.verse_key]?.color} className="qr-anchor" data-ayah-row={v.verse_number}>
      <Words inline fitted={fitted} verse={v} prefs={prefs} font={font}/>{!fitted && " "}
    </span>)}
  </div>;
});
