import { LANGUAGES, type Settings } from '../../format.ts';
import { NATIVE_NAMES, t } from '../../i18n/index.ts';
import { setSetting, settings } from '../../state.ts';
import { type Option, Select } from '../../ui/Field.tsx';
import { Row, Section } from '../../ui/List.tsx';
import { percent, SegRow, SliderRow, SwitchRow } from './controls.tsx';

/** "Auto" first, then every language by its own name, marked with its own `lang`: the names are never translated. */
const languageOptions = (): Option[] => [
  { value: 'auto', label: t('settings.languageAuto') },
  ...LANGUAGES.map((code) => ({ value: code as string, label: NATIVE_NAMES[code], lang: code })),
];

export const LayoutPane = () => (
  <>
    <Section>
      <Row tag="label" stack label={t('settings.language')}>
        <Select name="language" value={settings.value.language} options={languageOptions()}
          onValue={(v) => setSetting('language', v as Settings['language'])} />
      </Row>
    </Section>
    <Section>
      <SliderRow k="columns" label={t('layout.columns')} min={2} max={10} format={String} />
      <SliderRow k="maxWidth" label={t('layout.width')} hint={t('layout.widthHint')} min={40} max={100} step={5} format={(v) => percent(v / 100)} />
      <SliderRow k="gap" label={t('layout.spacing')} min={0} max={48} format={(v) => v + 'px'} />
    </Section>
    <Section>
      <SwitchRow k="fitScreen" label={t('layout.fitScreen')} hint={t('layout.fitScreenHint')} />
      <SwitchRow k="centered" label={t('layout.centerVertically')} hint={t('layout.centerVerticallyHint')} />
    </Section>
    <Section title={t('layout.groupsBar')}>
      <SegRow k="navPosition" label={t('layout.position')} options={[{ value: 'top', label: t('layout.top') }, { value: 'bottom', label: t('layout.bottom') }]} />
      <SegRow k="navAlign" label={t('common.alignment')} options={[{ value: 'left', label: t('common.left') }, { value: 'center', label: t('common.center') }, { value: 'right', label: t('common.right') }]} />
      <SegRow k="navSize" label={t('layout.size')} options={[{ value: 's', label: t('layout.sizeS') }, { value: 'm', label: t('layout.sizeM') }, { value: 'l', label: t('layout.sizeL') }]} />
    </Section>
  </>
);
