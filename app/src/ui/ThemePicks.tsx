import type { Palette } from '../format.ts';
import { cx } from './util.ts';
import './ThemePicks.css';

export type ThemeOption = { id: string; label: string; palette: Palette };

/** A row of themes, each drawn as a tiny page in its colors. */
export const ThemePicks = ({ id, options, value, onPick }: { id?: string; options: ThemeOption[]; value: string; onPick: (id: string) => void }) => (
  <div id={id} class="theme-picks">
    {options.map(({ id, label, palette: p }) => (
      <button key={id} type="button" data-id={id} class={cx('theme-pick', id === value && 'active')}
        style={{ '--p-bg': p.bg, '--p-surface': p.surface, '--p-text': p.text, '--p-accent': p.accent, '--p-nav': p.navActive }}
        onClick={() => onPick(id)}>
        <span class="theme-swatch"><i /><i /></span>
        {label}
      </button>
    ))}
  </div>
);
