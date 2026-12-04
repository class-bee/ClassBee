const formula = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g;

export function mathText(value, escape) {
  const text = String(value ?? '');
  if (!window.katex) return escape(text);
  let html = '';
  let start = 0;
  for (const found of text.matchAll(formula)) {
    html += escape(text.slice(start, found.index));
    try {
      html += window.katex.renderToString(found[1] ?? found[2], {
        displayMode: found[2] !== undefined, trust: false, throwOnError: true, maxExpand: 120, maxSize: 40,
      });
    } catch {
      html += escape(found[0]);
    }
    start = found.index + found[0].length;
  }
  return html + escape(text.slice(start));
}

export function containsFormula(value) {
  return Boolean(value?.includes('\\(') || value?.includes('\\['));
}
