import type { ComponentChildren } from 'preact';
import './Seg.css';
import { cx } from './util.ts';

export type SegOption<T extends string> = { value: T; label: ComponentChildren };

/** Segmented control: pick one of a few options that are all visible at once. */
export function Seg<T extends string>({ value, options, onValue, wide, id, setting }: {
  value: T;
  options: SegOption<T>[];
  onValue: (v: T) => void;
  wide?: boolean;
  id?: string;
  /** settings key, kept as data-setting for tests and styling */
  setting?: string;
}) {
  return (
    <div class={cx('seg', wide && 'wide')} id={id} data-setting={setting}>
      {options.map((o) => (
        <button key={o.value} type="button" data-value={o.value} class={cx(o.value === value && 'active')} onClick={() => onValue(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
