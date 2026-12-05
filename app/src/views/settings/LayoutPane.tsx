import { Section } from '../../ui/List.tsx';
import { SegRow, SliderRow, SwitchRow } from './controls.tsx';

export const LayoutPane = () => (
  <>
    <Section>
      <SliderRow k="columns" label="Columns" min={2} max={10} format={String} />
      <SliderRow k="maxWidth" label="Width" hint="Of the window" min={40} max={100} step={5} format={(v) => v + '%'} />
      <SliderRow k="gap" label="Spacing" min={0} max={48} format={(v) => v + 'px'} />
    </Section>
    <Section>
      <SwitchRow k="fitScreen" label="Fit to screen" hint="Shrink tiles so a group fits without scrolling" />
      <SwitchRow k="centered" label="Center vertically" hint="Keep tiles in the middle of the screen" />
    </Section>
    <Section title="Groups bar">
      <SegRow k="navPosition" label="Position" options={[{ value: 'top', label: 'Top' }, { value: 'bottom', label: 'Bottom' }]} />
      <SegRow k="navAlign" label="Alignment" options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }]} />
      <SegRow k="navSize" label="Size" options={[{ value: 's', label: 'S' }, { value: 'm', label: 'M' }, { value: 'l', label: 'L' }]} />
    </Section>
  </>
);
