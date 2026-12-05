import type { Palette } from '../format.ts';
import { ColorWell } from './Controls.tsx';
import { Row } from './List.tsx';
import './PaletteEditor.css';

const FIELDS: [keyof Palette, string][] = [
  ['bg', 'Background'], ['surface', 'Tiles and panels'], ['text', 'Text'], ['accent', 'Accent'],
  ['navBg', 'Groups bar'], ['navText', 'Groups bar text'], ['navActive', 'Active group'],
];

/** The seven colors of a custom theme. */
export const PaletteEditor = ({ id, value, onValue }: { id?: string; value: Palette; onValue: (p: Palette) => void }) => (
  <div id={id} class="palette-editor">
    {FIELDS.map(([field, label]) => (
      <Row key={field} tag="label" label={label}>
        <ColorWell field={field} value={value[field]} onValue={(v) => onValue({ ...value, [field]: v })} />
      </Row>
    ))}
  </div>
);
