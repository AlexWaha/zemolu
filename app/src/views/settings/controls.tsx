// Controls bound to one settings key: they show the current value and save changes right away.
import type { ComponentChildren } from 'preact';
import type { Settings } from '../../format.ts';
import { formatLocale } from '../../i18n/index.ts';
import { setSetting, settings } from '../../state.ts';
import { Slider, Switch } from '../../ui/Controls.tsx';
import { Row } from '../../ui/List.tsx';
import { Seg, type SegOption } from '../../ui/Seg.tsx';

/** A fraction as a locale percent, for slider values. */
export const percent = (fraction: number) => new Intl.NumberFormat(formatLocale(), { style: 'percent' }).format(fraction);

type Keys<V> = { [K in keyof Settings]: Settings[K] extends V ? K : never }[keyof Settings];

/** A whole row that toggles a boolean setting. */
export const SwitchRow = ({ k, label, hint }: { k: Keys<boolean>; label: string; hint?: string }) => (
  <Row tag="label" label={label} hint={hint}>
    <Switch setting={k} checked={settings.value[k]} onValue={(v) => setSetting(k, v)} />
  </Row>
);

/** A row with a slider for a number setting. */
export const SliderRow = ({ k, label, hint, min, max, step, format }: {
  k: Keys<number>;
  label: string;
  hint?: string;
  min: number;
  max: number;
  step?: number;
  format: (v: number) => string;
}) => (
  <Row slider label={label} hint={hint}>
    <Slider setting={k} value={settings.value[k]} min={min} max={max} step={step} format={format} onValue={(v) => setSetting(k, v)} />
  </Row>
);

/** A row with a segmented control for a setting with a few named values. */
export function SegRow<K extends Keys<string>>({ k, label, options, stack, wide }: {
  k: K;
  label?: string;
  options: SegOption<Settings[K] & string>[];
  stack?: boolean;
  wide?: boolean;
}): ComponentChildren {
  return (
    <Row label={label} stack={stack}>
      <Seg setting={k} wide={wide} value={settings.value[k] as Settings[K] & string} options={options}
        onValue={(v) => setSetting(k, v as Settings[K])} />
    </Row>
  );
}
