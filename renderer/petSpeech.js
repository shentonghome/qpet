// A small desktop companion has space for about two lines. Split the
// displayed text at phrasing breaks without changing the reply in memory.
export function bubblePages(line, columns) {
  const parts = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter(undefined, {granularity:'grapheme'}).segment(line), x=>x.segment)
    : Array.from(line);
  const max = Math.max(10, Math.min(52, Math.floor(columns) * 2));
  const pages = [];
  let start = 0;
  while (start < parts.length) {
    let end = start, used = 0, sentence = 0, clause = 0, word = 0;
    while (end < parts.length) {
      const ch = parts[end];
      const width = /^[\x00-\xff]$/.test(ch) ? 0.57 : 1;
      if (used+width > max && !/^[。？！…，、！？.,!?”’」』]$/u.test(ch)) break;
      used += width;
      end++;
      if (used >= max * 0.46 && /^[。！？!?…”’」』.]$/u.test(ch)) sentence = end;
      if (used >= max * 0.5 && /^[，,、；;：:]$/u.test(ch)) clause = end;
      if (/\s/u.test(ch)) word = end;
    }
    const next = end===parts.length ? end : sentence || clause || (word-start >= max/2 && word) || end;
    const page = parts.slice(start,next).join('').trim();
    if (page) pages.push(page);
    start = next;
  }
  return pages;
}
