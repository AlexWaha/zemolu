import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import './Menu.css';

export type MenuItem = [label: string, run: () => void, cls?: string];
const menu = signal<{ x: number; y: number; items: MenuItem[] } | null>(null);

/** Open the context menu at the pointer. Empty (null) items are skipped. */
export const showMenu = (e: MouseEvent, items: (MenuItem | null)[]) => {
  e.preventDefault();
  menu.value = { x: e.clientX, y: e.clientY, items: items.filter((i) => i != null) };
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
