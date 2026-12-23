import './StylePicks.css';
import { cx } from './util.ts';

type StyleOption<T extends string> = { id: T; label: string };

/** Choose a board style: each is drawn as a tiny board in that style, in the colors in use. */
export const StylePicks = <T extends string>({ id, options, value, onPick }: { id?: string; options: StyleOption<T>[]; value: T; onPick: (id: T) => void }) => (
  <div id={id} class="style-picks">
    {options.map((o) => (
      <button key={o.id} type="button" data-id={o.id} class={cx('style-pick', o.id === value && 'active')} aria-pressed={o.id === value} onClick={() => onPick(o.id)}>
        <span class="style-mini" aria-hidden="true"><i /><b /><em /></span>
        {o.label}
      </button>
    ))}
  </div>
);
