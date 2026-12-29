/**
 * ROYAL FLUSH — Magnetic Drag-to-Reorder (Mouse + Touch + Pen)
 *
 * - Pointer capture keeps tracking even when the finger leaves the card.
 * - Siblings slide aside in real time on a springy `translate` transition as the
 *   insertion slot changes, with a soft tick on every slot crossing.
 * - The dragged card leans into its horizontal velocity.
 * - On drop the visual positions are left in place, so the motion layer's FLIP
 *   (captured just before re-render) springs every card into its committed slot.
 */
import { sfx } from '../audio/index.js';

const SIBLING_EASE = 'translate 210ms cubic-bezier(.2,1.35,.35,1)';

export function enableRowDragReorder(containerEl, idAttr, onReorder) {
  if (!containerEl) return;

  containerEl.querySelectorAll(`[${idAttr}]`).forEach((el) => {
    let startX = 0;
    let startY = 0;
    let pointerId = null;
    let dragging = false;
    let siblings = [];
    let centers = [];
    let origIdx = 0;
    let curIdx = 0;
    let step = 0;
    let lastX = 0;
    let lastT = 0;
    let lean = 0;

    const computeIdx = (dx) => {
      if (centers.length <= 1 || step === 0) return origIdx;
      const x = centers[origIdx] + dx;
      return Math.max(0, Math.min(centers.length - 1, Math.round((x - centers[0]) / step)));
    };

    const layoutSiblings = (idx) => {
      siblings.forEach((sib, j) => {
        if (sib === el) return;
        let shift = 0;
        if (origIdx < idx && j > origIdx && j <= idx) shift = -step;
        else if (origIdx > idx && j >= idx && j < origIdx) shift = step;
        sib.style.translate = `${shift.toFixed(1)}px 0px`;
      });
    };

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastT = performance.now();
      pointerId = e.pointerId;
      dragging = false;
    });

    el.addEventListener('pointermove', (e) => {
      if (pointerId !== e.pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!dragging) {
        const thresh = e.pointerType === 'touch' ? 28 : 24;
        // Require a deliberate horizontal drag so rapid clicks & touch vertical scroll stay crisp
        if (Math.abs(dx) < thresh || Math.abs(dx) < Math.abs(dy) * 1.35) return;
        dragging = true;
        el.dataset.wasDragged = '1';
        el.classList.add('dragging');
        try { el.setPointerCapture(e.pointerId); } catch {}
        siblings = [...containerEl.querySelectorAll(`[${idAttr}]`)];
        centers = siblings.map((n) => {
          const r = n.getBoundingClientRect();
          return r.left + r.width / 2;
        });
        origIdx = siblings.indexOf(el);
        curIdx = origIdx;
        step = centers.length > 1 ? (centers[centers.length - 1] - centers[0]) / (centers.length - 1) : el.offsetWidth;
        siblings.forEach((s) => {
          if (s !== el) s.classList.add('drag-sibling');
          s.getAnimations?.().forEach(a => { if (a.id === 'mk-flip') a.finish(); });
        });
        sfx('card_select', { pitch: 0.8 });
      }

      const now = performance.now();
      const vx = (e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX;
      lastT = now;
      lean = lean * 0.75 + Math.max(-16, Math.min(16, vx * 9)) * 0.25;

      const lift = Math.max(-46, Math.min(14, dy)) - 26;
      el.style.translate = `${dx.toFixed(1)}px ${lift.toFixed(1)}px`;
      el.style.rotate = `${lean.toFixed(2)}deg`;
      el.style.setProperty('--card-scale', '1.1');

      const idx = computeIdx(dx);
      if (idx !== curIdx) {
        curIdx = idx;
        layoutSiblings(idx);
        sfx('card_slide', { pitch: 1 + (idx - origIdx) * 0.04 });
      }
    });

    const finish = (e) => {
      if (pointerId !== e.pointerId) return;
      pointerId = null;
      if (!dragging) return;
      dragging = false;
      try { el.releasePointerCapture(e.pointerId); } catch {}
      el.classList.remove('dragging');
      el.style.removeProperty('--card-scale');
      el.style.rotate = '';

      const ids = siblings.map(n => n.getAttribute(idAttr));
      const myId = el.getAttribute(idAttr);
      const nextOrder = ids.filter(id => id !== myId);
      nextOrder.splice(curIdx, 0, myId);

      if (nextOrder.join(',') !== ids.join(',')) {
        // Leave translate offsets in place: the motion layer captures them and springs to the new layout
        onReorder(nextOrder);
      } else {
        el.animate(
          [{ translate: el.style.translate || '0px 0px' }, { translate: '0px 0px' }],
          { duration: 320, easing: 'cubic-bezier(.2,1.4,.35,1)' }
        );
        el.style.translate = '';
        siblings.forEach((s) => {
          s.classList.remove('drag-sibling');
          if (s !== el) s.style.translate = '';
        });
      }
      setTimeout(() => { delete el.dataset.wasDragged; }, 80);
    };

    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
  });
}
