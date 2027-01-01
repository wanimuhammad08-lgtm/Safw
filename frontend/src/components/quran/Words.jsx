import { wordAudio } from "./wordAudio";
import { memo, useEffect, useRef, useState } from "react";
import { plain } from "./reader";

const fonts = new Map();
export function usePageFont(page, prefs, ref) {
  // Quran.com's color Hafs edition uses the V2 character map and COLRv1 page fonts.
  const version = prefs.script === "tajweed" ? "v4" : prefs.font;
  const name = (prefs.script === "tajweed" || (prefs.script === "uthmani" && /^v[12]$/.test(version))) && page ? "QCF_" + version + "_" + page : "";
  const [loaded, setLoaded] = useState("");
  useEffect(() => {
    if (prefs.mode==="translation" || !name || !window.FontFace || !ref.current) return;
    let live = true;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      if (!fonts.has(name)) {
        const url = "https://verses.quran.com/fonts/quran/hafs/" + version + (version === "v4" ? "/colrv1" : "") + "/woff2/p" + page + ".woff2";
        const font = new FontFace(name, "url(" + url + ")");
        fonts.set(name, font.load().then(f => document.fonts.add(f)));
      }
      fonts.get(name).then(() => { if (live) setLoaded(name); }).catch(() => fonts.delete(name));
    }, { rootMargin: "4200px" });
    observer.observe(ref.current);
    return () => { live = false; observer.disconnect(); };
  }, [name, version, page, ref, prefs.mode]);
  return name && loaded === name ? name : "";
}

function colored(word) {
  const text = word.text_uthmani_tajweed;
  if (!text) return word.text_uthmani;
  return text.split(/(<(?:rule|tajweed)\s+class=["']?[\w-]+["']?>.*?<\/(?:rule|tajweed)>)/gi)
    .map((part,i) => {
      const rule = part.match(/class=["']?([\w-]+)/);
      return rule ? <span key={i} className={"rule " + rule[1]}>{plain(part)}</span> : plain(part);
    });
}

export const Words = memo(function Words({ readOnly=false, spoken, through, verse, selected, prefs, font, inline = false, limit, fitted = false }) {
  const below = prefs.meaning || prefs.latin;
  const map = prefs.script === "tajweed" ? "v2" : prefs.font;
  const family = prefs.script === "indopak" ? "SafwIndoPak, 'Noto Naskh Arabic', serif"
    : prefs.font === "amiri" && prefs.script === "uthmani" ? "'Amiri Quran',serif"
    : prefs.font === "naskh" && prefs.script === "uthmani" ? undefined : "QpcHafs, 'Noto Naskh Arabic', serif";
  const words = limit ? verse.words.slice(0,limit) : verse.words;
  return <span dir="rtl" lang="ar" data-highlight={prefs.highlight || "gold"} data-script={prefs.script} className={"qr-words " + (inline ? "flow" : "") + (below ? " stacked" : "")}
    style={{ "--word-size":(prefs.wordSize || 14)+"px", "--qr-size":prefs.size+"px", fontFamily: font || family }}>
    {words.map(w => {
      const end = w.char_type_name === "end";
      const arabic = prefs.script === "indopak" ? w.text_indopak || w.text_uthmani : w.text_uthmani;
      const meaning = plain(w.translation?.text) || (end?"":"Meaning unavailable");
      const latin = w.transliteration?.text;
      const glyph = font && w[map + "_page"] === verse.page_number && w["code_" + map];
      const nastaleeq = prefs.script === "indopak" && w.text_indopak_nastaleeq;
      const content = nastaleeq || glyph || (prefs.script === "tajweed" ? colored(w) : arabic);
      if (readOnly) return <span key={w.position}>
        <span className={end?"qr-end":spoken && w.position>=spoken && w.position<=(through || spoken)?"qr-word spoken":"qr-word"}>
          <span aria-hidden={glyph || nastaleeq ? true : undefined}>{end?nastaleeq || glyph || "﴿"+arabic+"﴾":content}</span>
          {(glyph || nastaleeq) && <span className="sr-only">{arabic}</span>}
        </span>{" "}
      </span>;
      if (end) return <span key={w.position} data-line={w.line_number}><button className="qr-end" data-action="inspect" data-n={verse.verse_number}
        aria-label={"Study " + verse.verse_key}>{nastaleeq || glyph || "﴿" + arabic + "﴾"}</button></span>;
      return <span key={w.position} data-line={w.line_number}><button type="button" data-n={verse.verse_number} data-word={w.position}
        data-meaning={meaning} data-latin={latin} data-src={wordAudio(verse,w)} aria-label={[arabic,meaning,latin].filter(Boolean).join(" · ")}
        className={selected===w.position?"qr-word selected-word":"qr-word"}
        aria-pressed={selected ? selected===w.position : undefined}>
        <span aria-hidden="true">{content}</span>
        {prefs.latin && latin && <small dir="ltr" lang="en">{latin}</small>}
        {prefs.meaning && meaning && <small dir="auto" lang={prefs.language}>{meaning}</small>}
      </button>{!fitted && " "}</span>;
    })}
  </span>;
});

export function WordTip({ container, prefs }) {
  const tip = useRef(null);
  useEffect(() => {
    const area = container.current, bubble = tip.current;
    let target, timer, pinned, spoken, frame, group;
    const cancel = ()=>clearTimeout(timer);
    function hide() {
      clearTimeout(timer);
      target?.classList.remove("pointed");
      target = group = null;
      pinned = false;
      bubble.hidden = true;
    }
    function show(button, playing = false) {
      if (!button) return;
      cancel();
      if (button === target) return;
      hide();
      const phrase=playing ? [...area.querySelectorAll(".qr-word.spoken")] : [];
      const words=phrase.length ? phrase : [button];
      const join=key=>words.map(el=>el.dataset[key]).filter(Boolean).join(" ");
      const meaning=!prefs.noMeanings && join("meaning");
      const latin=join("latin");
      const text = [prefs.hoverMeaning && meaning, prefs.hoverLatin && latin].filter(Boolean);
      if (!text.length && playing) text.push(meaning || latin);
      if (!text[0]) return;
      target = button;
      group = words;
      if (!playing) button.classList.add("pointed");
      bubble.textContent = text.join("\n");
      bubble.hidden = false;
      position();
    }
    function position() {
      if (!target) return;
      const box=target.getBoundingClientRect();
      const end=group.length>1 ? group.at(-1).getBoundingClientRect() : box;
      const left=Math.min(box.left,end.left);
      const right=Math.max(box.left+box.width,end.left+end.width);
      const top=box.top, bottom=end.bottom;
      const ceiling=area.closest(".qr-reader")?.querySelector(".qr-bar")?.getBoundingClientRect().bottom || 0;
      const floor=document.querySelector(".qr-player")?.getBoundingClientRect().top || window.innerHeight;
      bubble.hidden=bottom<=ceiling || top>=floor;
      if(bubble.hidden) return;
      const width=bubble.offsetWidth, height=bubble.offsetHeight;
      const x=Math.max(8,Math.min(document.documentElement.clientWidth-width-8,(left+right-width)/2));
      const above=top-height-9;
      const y=above>=ceiling+6 ? above : bottom+8;
      // Follow the words through auto-scroll without covering the player.
      bubble.hidden=y+height>floor;
      bubble.style.left=x+"px";
      bubble.style.top=y+"px";
    }
    function reposition() {
      if (!spoken) return hide();
      if (!frame) frame=requestAnimationFrame(()=>{frame=0;position();});
    }
    function over(e) { if(!spoken && !pinned) show(e.target.closest("[data-word]")); }
    function out(e) {
      if (!spoken && !pinned && target && !target.contains(e.relatedTarget) && !bubble.contains(e.relatedTarget)) {
        cancel();
        timer=setTimeout(hide,170);
      }
    }
    function inspect(e) {
      e.stopPropagation();
      const button = target;
      hide();
      if(button) area.dispatchEvent(new CustomEvent("studyword",{detail:button}));
    }
    function tap(e) {
      if(spoken && !prefs.pronounce) return;
      const button = e.target.closest("[data-word]");
      if (!button) {if(!bubble.contains(e.target)) hide();return;}
      if(pinned && target===button) {inspect(e);return;}
      show(button);
      pinned=target===button;
    }
    function outside(e) {if(!spoken && !area.contains(e.target)) hide();}
    document.addEventListener("pointerdown",outside);
    function playing(e) {
      if(!prefs.playTip) return;
      spoken=e.detail;
      hide();
      if(spoken) show(spoken,true);
    }
    function key(e) { if (e.key === "Escape") hide(); }
    const listeners = { pointerover: over, pointerout: out, focusin: over, focusout: out, click: tap, keydown: key, reciting: playing };
    Object.entries(listeners).forEach(([type,fn]) => area.addEventListener(type,fn));
    // The player can already be on a word when the settings panel closes.
    const active=area.querySelector(".qr-word.spoken");
    if(active) playing({detail:active});
    bubble.addEventListener("pointerenter",cancel);
    bubble.addEventListener("pointerleave",out);
    bubble.addEventListener("click",inspect);
    window.addEventListener("scroll",reposition,true);
    window.addEventListener("resize",reposition);
    return () => {
      hide();
      Object.entries(listeners).forEach(([type,fn]) => area.removeEventListener(type,fn));
      bubble.removeEventListener("pointerenter",cancel);
      bubble.removeEventListener("pointerleave",out);
      bubble.removeEventListener("click",inspect);
      window.removeEventListener("scroll",reposition,true);
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown",outside);
      window.removeEventListener("resize",reposition);
    };
  },[container,prefs]);
  return <button hidden ref={tip} style={{fontSize:prefs.wordSize}} dir="auto" aria-label="Open word study" className="qr-tip"/>;
}

export function Translation({ item, n, preview=false }) {
  // Attach the superscript to its preceding word even at narrow widths.
  const chunks=item.text.split(/(<sup\b[^>]*>.*?<\/sup>)/gi);
  return <span dir={item.resource_id===831?"ltr":"auto"} lang={item.resource_id===831?"ur-Latn":undefined} className="qr-translation">{chunks.map((part,i)=>{
    if(i%2) return null;
    const text=part.replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&nbsp;/g,"\u00a0");
    const tag=chunks[i+1] || "";
    const ref=tag.match(/foot_note=["']?(\d+)/);
    const label=tag.replace(/<[^>]+>/g,"");
    if(!ref || preview) return tag?<span key={i}>{text}<sup>{label}</sup></span>:text;
    const word=text.match(/\S+\s*$/u)?.[0] || "";
    return <span key={i}>{text.slice(0,text.length-word.length)}<span className="qr-footnote-word">{word.trimEnd()}<sup>
      <button data-action="footnote" data-n={n} data-id={ref[1]} data-edition={item.resource_id} data-source={item.source}
        aria-label={"Footnote "+label}>{label}</button>
    </sup></span></span>;
  })}</span>;
}
