import { memo, useEffect, useRef, useState } from "react";
import { plain } from "./reader";

const fonts = new Map();
export function usePageFont(page, prefs, ref) {
  const version = prefs.font;
  const name = prefs.script === "uthmani" && /^v[12]$/.test(version) && page ? "QCF_" + version + "_" + page : "";
  const [loaded, setLoaded] = useState("");
  useEffect(() => {
    if (!name || !window.FontFace || !ref.current) return;
    let live = true;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      if (!fonts.has(name)) {
        const url = "https://verses.quran.com/fonts/quran/hafs/" + version + "/woff2/p" + page + ".woff2";
        const font = new FontFace(name, "url(" + url + ")");
        fonts.set(name, font.load().then(f => document.fonts.add(f)));
      }
      fonts.get(name).then(() => { if (live) setLoaded(name); }).catch(() => fonts.delete(name));
    }, { rootMargin: "650px" });
    observer.observe(ref.current);
    return () => { live = false; observer.disconnect(); };
  }, [name, version, page, ref]);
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

export const Words = memo(function Words({ verse, prefs, font, inline = false, limit, previousLine }) {
  const below = prefs.meaning || prefs.latin;
  const wrap = inline && prefs.mushafLines && !below;
  const words = limit ? verse.words.slice(0,limit) : verse.words;
  return <span dir="rtl" lang="ar" className={"qr-words " + (inline ? "flow" : "") + (below ? " stacked" : "")}
    style={{ "--qr-size":prefs.size+"px", fontFamily: font || (prefs.font==="qpc" && prefs.script==="uthmani" ? "QpcHafs, serif" : prefs.font === "amiri" && prefs.script === "uthmani" ? "'Amiri Quran',serif" : undefined) }}>
    {words.map((w,i) => {
      const prev = i ? words[i-1].line_number : previousLine;
      const lineBreak = wrap && prev && w.line_number && w.line_number !== prev ? <br/> : null;
      const end = w.char_type_name === "end";
      const arabic = prefs.script === "indopak" ? w.text_indopak || w.text_uthmani : w.text_uthmani;
      const meaning = plain(w.translation?.text) || (end?"":"Meaning unavailable");
      const latin = w.transliteration?.text;
      const glyph = font && w[prefs.font + "_page"] === verse.page_number && w["code_" + prefs.font];
      const content = glyph || (prefs.script === "tajweed" ? colored(w) : arabic);
      if (end) return <span key={w.position}>{lineBreak}<button className="qr-end" data-action="more" data-n={verse.verse_number}
        aria-label={"Verse options " + verse.verse_key}>{glyph || "﴿" + arabic + "﴾"}</button></span>;
      return <span key={w.position}>{lineBreak}<button type="button" data-n={verse.verse_number} data-word={w.position}
        data-meaning={meaning} data-latin={latin} data-src={w.audio_url} aria-label={[arabic,meaning,latin].filter(Boolean).join(" · ")}
        className="qr-word">
        <span aria-hidden="true">{content}</span>
        {prefs.latin && latin && <small dir="ltr" lang="en">{latin}</small>}
        {prefs.meaning && meaning && <small dir="auto" lang={prefs.language}>{meaning}</small>}
      </button>{" "}</span>;
    })}
  </span>;
});

export function WordTip({ container, prefs }) {
  const tip = useRef(null);
  useEffect(() => {
    const area = container.current, bubble = tip.current;
    let target, timer;
    function hide() {
      clearTimeout(timer);
      target = null;
      bubble.hidden = true;
    }
    function show(button, playing = false) {
      if (!button || button === target) return;
      hide();
      const { meaning, latin } = button.dataset;
      const text = [prefs.hoverMeaning && meaning, prefs.hoverLatin && latin].filter(Boolean);
      if (!text.length && playing && meaning) text.push(meaning);
      if (!text.length) return;
      target = button;
      bubble.textContent = text.join("\n");
      bubble.hidden = false;
      const { left, width, top, bottom } = button.getBoundingClientRect();
      const x = Math.max(8, Math.min(window.innerWidth - bubble.offsetWidth - 8, left + (width-bubble.offsetWidth)/2));
      const y = top - bubble.offsetHeight - 9;
      bubble.style.left = x + "px";
      bubble.style.top = (y < 106 ? bottom + 8 : y) + "px";
    }
    function over(e) { show(e.target.closest("[data-word]")); }
    function out(e) { if (target && !target.contains(e.relatedTarget)) hide(); }
    function tap(e) {
      const button = e.target.closest("[data-word]");
      if (button) { show(button); timer = setTimeout(hide, 2700); } else hide();
    }
    function playing(e) {
      if (prefs.playTip && e.detail) {
        target = null;
        show(e.detail,true);
      } else hide();
    }
    function key(e) { if (e.key === "Escape") hide(); }
    const listeners = { pointerover: over, pointerout: out, focusin: over, focusout: out, click: tap, keydown: key, reciting: playing };
    Object.entries(listeners).forEach(([type,fn]) => area.addEventListener(type,fn));
    window.addEventListener("scroll",hide,true);
    window.addEventListener("resize",hide);
    return () => {
      hide();
      Object.entries(listeners).forEach(([type,fn]) => area.removeEventListener(type,fn));
      window.removeEventListener("scroll",hide,true);
      window.removeEventListener("resize",hide);
    };
  },[container,prefs]);
  return <div hidden ref={tip} dir="auto" role="tooltip" className="qr-tip"/>;
}

export function Translation({ item, n }) {
  // Attach the superscript to its preceding word even at narrow widths.
  const chunks=item.text.split(/(<sup\b[^>]*>.*?<\/sup>)/gi);
  return <span dir="auto" className="qr-translation">{chunks.map((part,i)=>{
    if(i%2) return null;
    const text=part.replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&nbsp;/g,"\u00a0");
    const tag=chunks[i+1] || "";
    const ref=tag.match(/foot_note=["']?(\d+)/);
    const label=tag.replace(/<[^>]+>/g,"");
    if(!ref) return tag?<span key={i}>{text}<sup>{label}</sup></span>:text;
    const word=text.match(/\S+\s*$/u)?.[0] || "";
    return <span key={i}>{text.slice(0,text.length-word.length)}<span className="qr-footnote-word">{word.trimEnd()}<sup>
      <button data-action="footnote" data-n={n} data-id={ref[1]} data-edition={item.resource_id}
        aria-label={"Footnote "+label}>{label}</button>
    </sup></span></span>;
  })}</span>;
}
