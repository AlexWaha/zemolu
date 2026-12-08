import type { Palette } from '../format.ts';
import { type Key, t } from '../i18n/index.ts';
import { ColorWell } from './Controls.tsx';
import { Row } from './List.tsx';
import './PaletteEditor.css';

const FIELDS: [keyof Palette, Key][] = [
  ['bg', 'palette.bg'], ['surface', 'palette.surface'], ['text', 'palette.text'], ['accent', 'palette.accent'],
  ['navBg', 'palette.navBg'], ['navText', 'palette.navText'], ['navActive', 'palette.navActive'],
];

/** The seven colors of a custom theme. */
export const PaletteEditor = ({ id, value, onValue }: { id?: string; value: Palette; onValue: (p: Palette) => void }) => (
  <div id={id} class="palette-editor">
    {FIELDS.map(([field, label]) => (
      <Row key={field} tag="label" label={t(label)}>
        <ColorWell field={field} value={value[field]} onValue={(v) => onValue({ ...value, [field]: v })} />
      </Row>
    ))}
  </div>
);
