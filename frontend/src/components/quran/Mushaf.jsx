import { memo, useLayoutEffect, useRef } from "react";
import { Words } from "./Words";
import { arrangeLines } from "./lines";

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

export default memo(function Mushaf({list, prefs, font, page, single, active}) {
  const ref = useRef(null);
  const fitted = !prefs.meaning && !prefs.latin;
  useLayoutEffect(() => {
    if (!fitted) return;
    const root = ref.current;
    const tokens = [...root.querySelectorAll("[data-line]")];
    if (!tokens.length) return;
    let live = true, width;
    function fit() {
      if (!live || !root.clientWidth) return;
      width = root.clientWidth;
      const available = width - 2;
      const printed = prefs.mushafLines && !single && prefs.size <= 32;
      // Use the measured glyph widths for printed lines. Scale a larger
      // selection even after the reading column reaches its maximum width.
      const size = prefs.size * Math.min(1, root.parentElement.clientWidth / 462);
      root.style.setProperty("--page-size", size + "px");
      const measure = () => tokens.map(el => ({
        line: Number(el.dataset.line),
        width: el.firstElementChild.getBoundingClientRect().width,
        end: el.firstElementChild.classList.contains("qr-end")
      }));
      let metrics = measure();
      if (printed) {
        const max = Math.max(...arrangeLines(metrics, Infinity, 0, true).map(l => l.width + (font ? 0 : (l.count - 1) * size * .13)));
        if (max > available) {
          root.style.setProperty("--page-size", (size * (available - 1) / max) + "px");
          metrics = measure();
        }
      }
      const gap = font ? 0 : parseFloat(root.style.getPropertyValue("--page-size")) * .12;
      const rows = arrangeLines(metrics, available, gap, printed);
      const center = page < 3 || single;
      for (const {start, count, width:used} of rows) {
        const space = count > 1 ? Math.max(0, (available - used) / (count - 1)) : 0;
        const justify = !center && used > available * .6 && space < size * .72;
        for (let i = start; i < start + count; i++) {
          const last = i === start + count - 1;
          tokens[i].style.marginInlineEnd = (last ? 0 : justify ? space : gap) + "px";
          tokens[i].classList.toggle("qr-cut", last && i < tokens.length - 1);
        }
      }
      showLines(root);
    }
    fit();
    const observer = new ResizeObserver(() => { if (width !== root.clientWidth) fit(); });
    observer.observe(root);
    document.fonts?.ready.then(fit);
    return () => {
      live = false;
      observer.disconnect();
      for (const el of tokens) {
        el.style.removeProperty("margin-inline-end");
        el.classList.remove("qr-cut");
      }
    };
  }, [fitted, list, prefs, font, page, single]);
  useLayoutEffect(()=>{
    if (active && fitted) showLines(ref.current);
  },[active, fitted]);
  return <div ref={ref} dir="rtl" data-active={active || undefined} className={"qr-mushaf " + (fitted ? "qr-fitted" : "")}
    style={{"--line-width": Math.min(740,prefs.size * 17.8) + "px"}}>
    {list.map(v => <span key={v.id} className="qr-anchor" data-ayah-row={v.verse_number}>
      <Words inline fitted={fitted} verse={v} prefs={prefs} font={font}/>{!fitted && " "}
    </span>)}
  </div>;
});
