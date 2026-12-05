import './Controls.css';

/** On/off toggle. Put it inside a <Row tag="label"> so the whole row is clickable. */
export const Switch = ({ checked, onValue, setting }: { checked: boolean; onValue: (v: boolean) => void; setting?: string }) => (
  <input type="checkbox" class="switch" data-setting={setting} checked={checked} onInput={(e) => onValue(e.currentTarget.checked)} />
);

/** Range slider with its value shown next to it. */
export function Slider({ value, min, max, step = 1, format, onValue, setting }: {
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (v: number) => string;
  onValue: (v: number) => void;
  setting?: string;
}) {
  const fill = ((value - min) / (max - min)) * 100 + '%';
  return (
    <div class="slider">
      <input type="range" min={min} max={max} step={step} value={value} data-setting={setting} style={{ '--fill': fill }}
        onInput={(e) => onValue(Number(e.currentTarget.value))} />
      <output>{format(value)}</output>
    </div>
  );
}

/** Round color well. */
export const ColorWell = ({ value, onValue, field }: { value: string; onValue: (v: string) => void; field?: string }) => (
  <input type="color" class="swatch" data-field={field} value={value} onInput={(e) => onValue(e.currentTarget.value)} />
);
