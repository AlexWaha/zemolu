// Pointer-based drag and drop with live reordering. Native HTML drag and drop is not used:
// it cannot show a hand cursor or animate neighbours out of the way.
// The dragged element is moved in the DOM while dragging and put back where it was on drop;
// the new order is then drawn from state by Preact, which owns the DOM.
import { useEffect, useRef } from 'preact/hooks';

type Options = {
  container: HTMLElement;
  /** Selector of draggable children. */
  items: string;
  /** Live reordering inside the container is allowed (false: only drop targets work). */
  canSort: () => boolean;
  /** Selector of elements outside the list that accept an item (e.g. group tabs). */
  dropTargets?: string;
  /** Can this target take the dragged item? */
  accepts?: (target: HTMLElement, id: string) => boolean;
  onSort: (id: string, order: string[]) => void;
  onDropOnTarget?: (id: string, target: HTMLElement) => void;
  /** The drag moved over another tile but live reordering is off (canSort false): the drop changed nothing. */
  onSortRefused?: () => void;
  /** The pointer moved far enough: a drag began, before any tile is moved. */
  onDragStart?: () => void;
};

const THRESHOLD = 6;
const EDGE = 48;

/** True while any drag is running; renders should wait until it ends. */
export let dragging = false;

/** The page's easing curve (--ease in base.css), for animations started from script. */
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True from the end of a drag until the next frame: what renders then was not painted yet (the drag put the DOM back), so it must not animate. */
export let justDropped = false;

/** Slide an element that was moved by (dx, dy) from where it was to where it is now. */
export function slide(el: HTMLElement, dx: number, dy: number): Animation | undefined {
  if (reduced()) return;
  return el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 200, easing: EASE });
}

/** Fade in an element that just appeared. */
export function fadeIn(el: HTMLElement): Animation | undefined {
  if (reduced()) return;
  return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASE });
}

/** Animate siblings from their old positions to the new ones (FLIP). */
function moveWithAnimation(items: HTMLElement[], move: () => void) {
  const before = new Map(items.map((el) => [el, el.getBoundingClientRect()]));
  move();
  for (const el of items) {
    const a = before.get(el)!;
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left;
    const dy = a.top - b.top;
    if (dx || dy) slide(el, dx, dy);
  }
}

export function sortable(o: Options) {
  const onDown = (down: PointerEvent) => {
    if (down.button !== 0 || down.pointerType === 'touch') return;
    const item = (down.target as Element).closest<HTMLElement>(o.items);
    if (!item || !o.container.contains(item)) return;
    const id = item.dataset.id!;
    const start = { x: down.clientX, y: down.clientY };
    let ghost: HTMLElement | null = null;
    let target: HTMLElement | null = null;
    let refused = false;
    let offset = { x: 0, y: 0 };
    const startOrder = () => [...o.container.querySelectorAll<HTMLElement>(o.items)].map((el) => el.dataset.id!);
    const initial = startOrder();
    const home = item.nextSibling;

    const begin = () => {
      o.onDragStart?.(); // before the measure: a tile still in its entrance would report the tile-in transform
      const r = item.getBoundingClientRect();
      offset = { x: start.x - r.left, y: start.y - r.top };
      ghost = item.cloneNode(true) as HTMLElement;
      ghost.classList.add('drag-ghost');
      Object.assign(ghost.style, { width: r.width + 'px', height: r.height + 'px', left: r.left + 'px', top: r.top + 'px' });
      document.body.append(ghost);
      item.classList.add('drag-placeholder');
      document.body.classList.add('is-dragging');
      dragging = true;
    };

    const move = (e: PointerEvent) => {
      if (!ghost) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < THRESHOLD) return;
        begin();
      }
      ghost!.style.transform = `translate(${e.clientX - offset.x - parseFloat(ghost!.style.left)}px, ${e.clientY - offset.y - parseFloat(ghost!.style.top)}px)`;
      if (e.clientY > innerHeight - EDGE) document.body.scrollBy(0, 12);
      else if (e.clientY < EDGE) document.body.scrollBy(0, -12);

      const under = document.elementFromPoint(e.clientX, e.clientY);
      const drop = o.dropTargets ? under?.closest<HTMLElement>(o.dropTargets) ?? null : null;
      const next = drop && (!o.accepts || o.accepts(drop, id)) ? drop : null;
      if (next !== target) {
        target?.classList.remove('drop-into');
        next?.classList.add('drop-into');
        target = next;
      }
      if (target) return void (refused = false);

      // refused stays set over gaps, the add tile, empty grid space and outside the grid; it clears on the dragged tile or over a group tab
      if (!under || !o.container.contains(under)) return;
      const over = under.closest<HTMLElement>(o.items);
      if (over === item) return void (refused = false);
      if (!over) return;
      if (!o.canSort()) return void (refused = true);
      const r = over.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      if ((after ? over.nextElementSibling : over.previousElementSibling) === item) return;
      const all = [...o.container.querySelectorAll<HTMLElement>(o.items)];
      moveWithAnimation(all, () => over.insertAdjacentElement(after ? 'afterend' : 'beforebegin', item));
    };

    const end = (e: PointerEvent) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      removeEventListener('keydown', esc);
      if (!ghost) return;
      // the drag ends with a click on whatever is under the pointer: swallow it
      addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', swallow, true), 0);

      justDropped = true;
      requestAnimationFrame(() => (justDropped = false));
      const g: HTMLElement = ghost;
      const r = item.getBoundingClientRect();
      if (reduced()) g.remove();
      else g.animate([{ transform: g.style.transform }, { transform: `translate(${r.left - parseFloat(g.style.left)}px, ${r.top - parseFloat(g.style.top)}px)` }], { duration: 160, easing: 'ease-out' })
        .finished.finally(() => g.remove());
      item.classList.remove('drag-placeholder');
      document.body.classList.remove('is-dragging');
      target?.classList.remove('drop-into');
      dragging = false;

      const order = startOrder();
      o.container.insertBefore(item, home);
      if (e.type === 'pointercancel') return;
      if (target && o.onDropOnTarget) return o.onDropOnTarget(id, target);
      if (order.join() !== initial.join()) o.onSort(id, order);
      else if (refused) o.onSortRefused?.();
    };
    const swallow = (c: Event) => {
      c.preventDefault();
      c.stopPropagation();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && end(new PointerEvent('pointercancel'));

    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    addEventListener('keydown', esc);
  };
  o.container.addEventListener('pointerdown', onDown);
  return () => o.container.removeEventListener('pointerdown', onDown);
}

/** sortable() on a component's element; the options are read fresh on every drag. */
export function useSortable(ref: { current: HTMLElement | null }, options: Omit<Options, 'container'>) {
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => sortable({
    container: ref.current!,
    get items() { return latest.current.items; },
    get dropTargets() { return latest.current.dropTargets; },
    canSort: () => latest.current.canSort(),
    accepts: (t, id) => latest.current.accepts?.(t, id) ?? true,
    onSort: (id, order) => latest.current.onSort(id, order),
    onDropOnTarget: (id, t) => latest.current.onDropOnTarget?.(id, t),
    onSortRefused: () => latest.current.onSortRefused?.(),
    onDragStart: () => latest.current.onDragStart?.(),
  }), []);
}
