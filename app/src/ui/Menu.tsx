import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import './Menu.css';

export type MenuItem = [label: string, run: () => void, cls?: string];
const menu = signal<{ x: number; y: number; items: MenuItem[] } | null>(null);

/** Open the menu at the pointer, or under a button. Empty (null) items are skipped. */
export const showMenu = (at: MouseEvent | Element, items: (MenuItem | null)[]) => {
  let x, y;
  if (at instanceof Element) {
    const r = at.getBoundingClientRect();
    [x, y] = [r.left, r.bottom + 6];
  } else {
    at.preventDefault();
    [x, y] = [at.clientX, at.clientY];
  }
  menu.value = { x, y, items: items.filter((i) => i != null) };
};
export const hideMenu = () => (menu.value = null);

/** Render once near the root. */
export function MenuHost() {
  const ref = useRef<HTMLDivElement>(null);
  const m = menu.value;

  useEffect(() => {
    const outside = (e: Event) => !(e.target as Element).closest?.('#menu') && hideMenu();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && hideMenu();
    addEventListener('click', outside);
    addEventListener('blur', hideMenu);
    addEventListener('scroll', hideMenu, true);
    addEventListener('keydown', esc);
    return () => {
      removeEventListener('click', outside);
      removeEventListener('blur', hideMenu);
      removeEventListener('scroll', hideMenu, true);
      removeEventListener('keydown', esc);
    };
  }, []);

  // keep the menu inside the window
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !m) return;
    const r = el.getBoundingClientRect();
    el.style.left = Math.min(m.x, innerWidth - r.width - 8) + 'px';
    el.style.top = Math.min(m.y, innerHeight - r.height - 8) + 'px';
  });

  if (!m) return null;
  return (
    <div id="menu" class="menu" ref={ref}>
      {m.items.map(([label, run, cls]) => (
        <button key={label} class={cls} onClick={() => { hideMenu(); run(); }}>{label}</button>
      ))}
    </div>
  );
}
