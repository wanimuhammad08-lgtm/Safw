// Preserve page lines where they fit. At larger settings wrap at word
// boundaries, keeping verse markers with the preceding word when possible.
export function arrangeLines(words, available, gap, printed) {
  const rows = [];
  let row;
  words.forEach(({line,width}, i) => {
    const next = words[i+1];
    const reserve = next?.end && (!printed || next.line === line) ? gap + next.width : 0;
    if (!row || (printed && line !== words[i-1].line) ||
        row.width + row.count * gap + width + reserve > available) {
      row = {start:i, count:0, width:0};
      rows.push(row);
    }
    row.count++;
    row.width += width;
  });
  return rows;
}

// Page font downloads can change glyph widths, never the number of printed lines.
// Keep each source line together and leave a small allowance for pixel rounding.
export function printedLayout(metrics, available, size, glyphs) {
  const rows = arrangeLines(metrics, Infinity, 0, true);
  const gap = glyphs ? 0 : size * .12;
  const widest = Math.max(1, ...rows.map(row => row.width + (row.count - 1) * gap));
  const scale = Math.min(1, Math.max(1,available - 2) / widest);
  return { rows, size:size * scale, gap:gap * scale, step:Math.round(size * 1.86) };
}
