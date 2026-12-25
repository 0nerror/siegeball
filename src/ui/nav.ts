/** Spatial focus movement so every menu works from arrow keys and a gamepad alike. */
const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), a[href]';

export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.offsetParent !== null || e.getClientRects().length > 0);
}

export function focusFirst(root: HTMLElement) {
  const el = root.querySelector<HTMLElement>('[data-focus]:not(:disabled)') ?? focusables(root)[0];
  el?.focus({ preventScroll: true });
}

export interface Box { left: number; right: number; top: number; bottom: number }
/** Index of the best neighbour in a direction, or -1. Pure, for testing. */
export function pickNeighbour(from: Box, boxes: Box[], dx: number, dy: number): number {
  let best = -1, score = Infinity;
  const cx = (from.left + from.right) / 2, cy = (from.top + from.bottom) / 2;
  boxes.forEach((b, i) => {
    const bx = (b.left + b.right) / 2, by = (b.top + b.bottom) / 2;
    const along = dx ? (bx - cx) * dx : (by - cy) * dy;
    if (along <= 2) return;
    // Rows that overlap on the cross axis are strongly preferred.
    const gap = dx ? Math.max(0, b.top - from.bottom, from.top - b.bottom) : Math.max(0, b.left - from.right, from.left - b.right);
    const cross = dx ? Math.abs(by - cy) : Math.abs(bx - cx);
    const edge = dx ? Math.max(0, dx > 0 ? b.left - from.right : from.left - b.right) : Math.max(0, dy > 0 ? b.top - from.bottom : from.top - b.bottom);
    const s = edge + gap * 4 + cross * 0.35 + (dx && gap > 0 ? 400 : 0);
    if (s < score) { score = s; best = i; }
  });
  return best;
}

export function move(root: HTMLElement, dx: number, dy: number) {
  document.body.classList.add('nav-keys');
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !root.contains(cur)) { focusFirst(root); return; }
  if (dx && cur instanceof HTMLInputElement && cur.type === 'range') {
    cur.value = String(+cur.value + dx * +cur.step);
    cur.dispatchEvent(new Event('input'));
    return;
  }
  const all = focusables(root).filter((e) => e !== cur);
  const i = pickNeighbour(cur.getBoundingClientRect(), all.map((e) => e.getBoundingClientRect()), dx, dy);
  if (i >= 0) { all[i]!.focus({ preventScroll: true }); all[i]!.scrollIntoView({ block: 'nearest' }); }
}
