/**
 * ROYAL FLUSH — Engine Color Markup Renderer
 * Safely escapes HTML and turns `{C:chips}+30 칩{/}` into styled spans.
 */

const ALLOWED = new Set(['chips', 'mult', 'xmult', 'money', 'attention', 'tarot', 'planet', 'spectral']);

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderMarkup(text) {
  const safe = escapeHtml(text);
  return safe.replace(/\{C:([a-z]+)\}([\s\S]*?)\{\/\}/g, (_, tag, inner) => {
    const cls = ALLOWED.has(tag) ? `mk-${tag}` : '';
    return cls ? `<span class="${cls}">${inner}</span>` : inner;
  });
}
