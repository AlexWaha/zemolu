// Parts of the board that only some styles show: Grid renders them, the styles dress them.
import { useEffect, useState } from 'preact/hooks';

/** The group name and its tile count as a heading over the grid (Brutal). */
export const BoardTitle = ({ name, count }: { name: string; count: number }) => (
  <h1 class="board-title"><span>{name}</span><small>{count}</small></h1>
);

/** A status line under the board: the group, and the address of the hovered or focused tile (Terminal). */
export function BoardStatus({ grid, group }: { grid: { current: HTMLElement | null }; group: string }) {
  const [address, setAddress] = useState('');
  // own listeners: a state in Grid would refit the board on every hover
  useEffect(() => {
    const el = grid.current!;
    const show = (target: EventTarget | null) => setAddress((target as Element | null)?.closest('a.tile')?.getAttribute('href') ?? '');
    const point = (e: Event) => show(e.target);
    const leave = () => show(el.querySelector('a.tile:focus-visible'));
    const blur = (e: FocusEvent) => show(e.relatedTarget);
    el.addEventListener('pointerover', point);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('focusin', point);
    el.addEventListener('focusout', blur);
    return () => {
      el.removeEventListener('pointerover', point);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('focusin', point);
      el.removeEventListener('focusout', blur);
    };
  }, []);
  return (
    <footer class="board-status">
      <b>{group}</b>
      <span>{address}</span>
    </footer>
  );
}
