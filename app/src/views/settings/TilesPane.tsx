import { Section } from '../../ui/List.tsx';
import { SegRow, SliderRow, SwitchRow } from './controls.tsx';

const shape = (ratio: string, label: string) => ({
  value: ratio,
  label: <><i class="shape" style={{ aspectRatio: ratio }} />{label}</>,
});

export const TilesPane = () => (
  <>
    <Section title="Preview">
      <SegRow k="ratio" label="Shape" stack options={[shape('16/10', '16:10'), shape('16/9', '16:9'), shape('4/3', '4:3'), shape('1/1', '1:1')]} />
      <SliderRow k="radius" label="Corner radius" min={0} max={24} format={(v) => v + 'px'} />
      <SwitchRow k="shadow" label="Shadow" />
    </Section>
    <Section title="Titles">
      <SwitchRow k="showTitles" label="Show titles" />
      <SwitchRow k="showHost" label="Show site address" hint="On tiles without a screenshot" />
      <SegRow k="titleAlign" label="Alignment" options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }]} />
    </Section>
    <Section title="Behavior">
      <SegRow k="sortBy" label="Order" stack options={[{ value: 'manual', label: 'Manual' }, { value: 'name', label: 'Name' }, { value: 'visits', label: 'Most visited' }]} />
      <SwitchRow k="openInNewTab" label="Open in new tab" />
      <SegRow k="addTile" label="Add button" options={[{ value: 'corner', label: 'Corner' }, { value: 'grid', label: 'Last tile' }, { value: 'off', label: 'Hidden' }]} />
    </Section>
  </>
);
