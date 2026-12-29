/**
 * ROYAL FLUSH — Pointer-Event Drag-to-Reorder Helper (Mouse + Touch)
 * Distinguishes clean clicks from intentional drags for both Hand cards and Jokers.
 */

export function enableRowDragReorder(containerEl, idAttr, onReorder) {
  if (!containerEl) return;

  containerEl.querySelectorAll(`[${idAttr}]`).forEach((el) => {
    let startX = 0;
    let pointerId = null;
    let dragging = false;

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      startX = e.clientX;
      pointerId = e.pointerId;
      dragging = false;
    });

    el.addEventListener('pointermove', (e) => {
      if (pointerId !== e.pointerId) return;
      const dx = e.clientX - startX;
      if (!dragging && Math.abs(dx) > 16) {
        dragging = true;
        el.classList.add('dragging');
        el.dataset.wasDragged = '1';
      }
      if (dragging) {
        el.style.transform = `translate3d(${dx}px, -24px, 0) rotate(${Math.max(-10, Math.min(10, dx * 0.08))}deg) scale(1.08)`;
      }
    });

    const finish = (e) => {
      if (pointerId !== e.pointerId) return;
      pointerId = null;
      if (!dragging) return;
      dragging = false;
      el.classList.remove('dragging');
      el.style.transform = '';

      const items = [...containerEl.querySelectorAll(`[${idAttr}]`)];
      const dropX = e.clientX;
      const curOrder = items.map(n => n.getAttribute(idAttr));
      const myId = el.getAttribute(idAttr);
      const without = items.filter(n => n !== el);

      let insertIdx = without.length;
      for (let i = 0; i < without.length; i++) {
        const r = without[i].getBoundingClientRect();
        if (dropX < r.left + r.width / 2) {
          insertIdx = i;
          break;
        }
      }
      const nextOrder = without.map(n => n.getAttribute(idAttr));
      nextOrder.splice(insertIdx, 0, myId);

      if (nextOrder.join(',') !== curOrder.join(',')) {
        onReorder(nextOrder);
      }
      setTimeout(() => { delete el.dataset.wasDragged; }, 80);
    };

    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
  });
}
