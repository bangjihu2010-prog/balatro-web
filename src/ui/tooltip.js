/**
 * ROYAL FLUSH — Viewport-Clamped Rich Luxury Casino Tooltip
 * Supports mouse hover and touch tap-to-inspect toggle with outside-tap dismissal.
 */
import { escapeHtml, renderMarkup } from './markup.js';

let el = null;
let hideTimer = null;
let currentTargetEl = null;
let dismissBound = false;

function ensureEl() {
  if (!el) el = document.getElementById('tooltip');
  if (!dismissBound && typeof document !== 'undefined') {
    dismissBound = true;
    document.addEventListener('pointerdown', (e) => {
      if (e.target.closest?.('.inline-action-strip')) return;
      if (!e.target.closest?.('.card-wrap')) {
        hideTooltipNow();
        document.querySelectorAll('.inline-action-strip').forEach(s => s.remove());
      }
    });
  }
  return el;
}

export function showTooltip({ name, badge, badgeColor, desc, tags = [], meta = '' }, targetEl, opts = {}) {
  const node = ensureEl();
  if (!node || !targetEl) return;
  if (opts.toggle && currentTargetEl === targetEl && node.classList.contains('visible')) {
    hideTooltipNow();
    return;
  }
  clearTimeout(hideTimer);
  currentTargetEl = targetEl;

  const badgeHtml = badge
    ? `<span class="tt-badge" style="background:${escapeHtml(badgeColor || '#5a2c1a')}">${escapeHtml(badge)}</span>`
    : '';
  const tagsHtml = tags.length > 0 || meta
    ? `<div class="tt-meta">${tags.map(t => `<span class="tt-tag">${escapeHtml(t)}</span>`).join('')}${meta ? `<span>${escapeHtml(meta)}</span>` : ''}</div>`
    : '';

  node.innerHTML = `
    <div class="tt-head">
      <div class="tt-name">${escapeHtml(name)}</div>
      ${badgeHtml}
    </div>
    <div class="tt-desc">${renderMarkup(desc || '')}</div>
    ${tagsHtml}
  `;

  node.classList.add('visible');
  node.setAttribute('aria-hidden', 'false');

  // Position clamped inside viewport (keep clear of floating Sell/Use strip below rack cards)
  const rect = targetEl.getBoundingClientRect();
  const tw = node.offsetWidth || 240;
  const th = node.offsetHeight || 100;
  const isRackCard = Boolean(targetEl.closest?.('#joker-rack, #cons-rack'));
  let left = rect.left + rect.width / 2 - tw / 2;
  let top = rect.top - th - 10;

  if (top < 10) {
    top = rect.bottom + (isRackCard ? 58 : 10);
  }
  if (top + th > window.innerHeight - 10) top = window.innerHeight - th - 10;
  if (left < 10) left = 10;
  if (left + tw > window.innerWidth - 10) left = window.innerWidth - tw - 10;

  node.style.left = `${Math.round(left)}px`;
  node.style.top = `${Math.round(top)}px`;
}

export function hideTooltip() {
  const node = ensureEl();
  if (!node) return;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    node.classList.remove('visible');
    node.setAttribute('aria-hidden', 'true');
    currentTargetEl = null;
  }, 60);
}

export function hideTooltipNow() {
  const node = ensureEl();
  if (!node) return;
  clearTimeout(hideTimer);
  node.classList.remove('visible');
  node.setAttribute('aria-hidden', 'true');
  currentTargetEl = null;
}
