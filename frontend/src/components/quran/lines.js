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
