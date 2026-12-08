import { t } from '../../i18n/index.ts';
import { Section } from '../../ui/List.tsx';
import { SegRow, SliderRow, SwitchRow } from './controls.tsx';

const shape = (ratio: string, label: string) => ({
  value: ratio,
  label: <><i class="shape" style={{ aspectRatio: ratio }} />{label}</>,
});

export const TilesPane = () => (
  <>
    <Section title={t('tiles.sectionPreview')}>
      <SegRow k="ratio" label={t('tiles.shape')} stack options={[shape('16/10', '16:10'), shape('16/9', '16:9'), shape('4/3', '4:3'), shape('1/1', '1:1')]} />
      <SliderRow k="radius" label={t('tiles.radius')} min={0} max={24} format={(v) => v + 'px'} />
      <SwitchRow k="shadow" label={t('tiles.shadow')} />
    </Section>
    <Section title={t('tiles.sectionTitles')}>
      <SwitchRow k="showTitles" label={t('tiles.showTitles')} />
      <SwitchRow k="showHost" label={t('tiles.showHost')} hint={t('tiles.showHostHint')} />
      <SegRow k="titleAlign" label={t('common.alignment')} options={[{ value: 'left', label: t('common.left') }, { value: 'center', label: t('common.center') }, { value: 'right', label: t('common.right') }]} />
    </Section>
    <Section title={t('tiles.sectionBehavior')}>
      <SegRow k="sortBy" label={t('tiles.order')} stack options={[{ value: 'manual', label: t('tiles.sortManual') }, { value: 'name', label: t('tiles.sortName') }, { value: 'visits', label: t('tiles.sortVisits') }]} />
      <SwitchRow k="openInNewTab" label={t('tiles.openInNewTab')} />
      <SegRow k="addTile" label={t('tiles.addButton')} options={[{ value: 'corner', label: t('tiles.addCorner') }, { value: 'grid', label: t('tiles.addLast') }, { value: 'off', label: t('tiles.addHidden') }]} />
    </Section>
  </>
);
