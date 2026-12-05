import type { ComponentChildren } from 'preact';
import './List.css';
import { cx } from './util.ts';

/** A titled card of rows, like iOS settings. */
export const Section = ({ title, children }: { title?: string; children: ComponentChildren }) => (
  <>
    {title && <p class="group-title">{title}</p>}
    <div class="group">{children}</div>
  </>
);

/**
 * One line in a Section: a label (with an optional hint) and a control.
 * `tag="label"` makes the whole row toggle the switch inside it; `stack` puts the control under the label;
 * `slider` gives the label a fixed width so sliders line up.
 */
export function Row({ label, hint, tag = 'div', stack, slider, children }: {
  label?: string;
  hint?: string;
  tag?: 'div' | 'label';
  stack?: boolean;
  slider?: boolean;
  children?: ComponentChildren;
}) {
  const Tag = tag;
  return (
    <Tag class={cx('row', stack && 'stack', slider && 'slider-row')}>
      {label && <span class="row-label">{label}{hint && <small>{hint}</small>}</span>}
      {children}
    </Tag>
  );
}
