import { currentGroup, globalBgImage, setBgImage } from '../../actions.ts';
import { LANGUAGES, type Palette, schemeChange, type Settings, STYLE_SCHEME, type Style, styleChange, STYLES } from '../../format.ts';
import { type Key, NATIVE_NAMES, t } from '../../i18n/index.ts';
import { readFile } from '../../image.ts';
import { type Kind, previewKind, setSetting, settings, update } from '../../state.ts';
import { Button } from '../../ui/Button.tsx';
import { DropHint, DropZone } from '../../ui/DropZone.tsx';
import { Hint, type Option, Select, TextInput } from '../../ui/Field.tsx';
import { FileButton } from '../../ui/FileButton.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PaletteEditor } from '../../ui/PaletteEditor.tsx';
import { Row, Section } from '../../ui/List.tsx';
import { StylePicks } from '../../ui/StylePicks.tsx';
import { ThemePicks } from '../../ui/ThemePicks.tsx';
import { cssUrl, cx } from '../../ui/util.ts';
import { CUSTOM_KEY, groupPalette, paletteOf, PRESETS, shownKind, THEME_KEY, themeLabel } from '../theme.ts';
import { percent, SegRow, SliderRow } from './controls.tsx';
import './LookPane.css';

/** Preset themes of one kind plus "Custom" with its seven colors. Touching it previews that kind in Auto mode. */
function ThemeSection({ kind }: { kind: Kind }) {
  const s = settings.value;
  const current = s[THEME_KEY[kind]];
  const custom = s[CUSTOM_KEY[kind]];
  const all: [string, Palette][] = [...Object.entries(PRESETS[kind]), ['custom', custom]];
  return (
    <div id={kind + 'Section'}>
      <Section title={kind === 'light' ? t('look.lightTheme') : t('look.darkTheme')}>
        <Row>
          <ThemePicks id={kind + 'Themes'} value={current}
            options={all.map(([id, palette]) => ({ id, palette, label: themeLabel(id) }))}
            onPick={(id) => {
              previewKind.value = kind;
              setSetting(THEME_KEY[kind], id as never);
            }} />
        </Row>
        {current === 'custom' && (
          <PaletteEditor id={kind + 'Custom'} value={custom} onValue={(p) => {
            previewKind.value = kind;
            setSetting(CUSTOM_KEY[kind], p);
          }} />
        )}
      </Section>
    </div>
  );
}

const STYLE_NAMES: Record<Style, Key> = {
  classic: 'style.classic', glass: 'style.glass', calm: 'style.calm', brutal: 'style.brutal', tactile: 'style.tactile', terminal: 'style.terminal',
};

/** The board styles, and the offer of the style's own preset when other colors are on screen. */
function StyleSection() {
  const s = settings.value;
  const kind = shownKind(s);
  const scheme = STYLE_SCHEME[s.style];
  // Classic goes with Zemolu in light and in dark
  const own = s.style === 'classic' ? PRESETS[kind].zemolu : PRESETS[scheme.kind][scheme.id];
  // a group's own theme hides the board's: the button would change nothing on screen
  const offer = !groupPalette(currentGroup()) && paletteOf(s, kind) !== own;
  return (
    <Section title={t('look.sectionStyle')}>
      <Row stack>
        <StylePicks id="styles" value={s.style} options={STYLES.map((id) => ({ id, label: t(STYLE_NAMES[id]) }))}
          onPick={(id) => {
            // the style in use keeps the user's radius
            if (id !== s.style) update((draft) => void Object.assign(draft.settings, styleChange(id)));
          }} />
        {offer && (
          <Button id="styleColors" onClick={() => update((draft) => void Object.assign(draft.settings, schemeChange(s.style)))}>
            {t('look.useStyleColors', { name: themeLabel(scheme.id) })}
          </Button>
        )}
      </Row>
    </Section>
  );
}

/** "Auto" first, then every language by its own name, marked with its own `lang`: the names are never translated. */
const languageOptions = (): Option[] => [
  { value: 'auto', label: t('settings.languageAuto') },
  ...LANGUAGES.map((code) => ({ value: code as string, label: NATIVE_NAMES[code], lang: code })),
];

export function LookPane() {
  const s = settings.value;
  const image = globalBgImage();
  return (
    <>
      <Section>
        <Row tag="label" stack label={t('settings.language')}>
          <Select name="language" value={s.language} options={languageOptions()}
            onValue={(v) => setSetting('language', v as Settings['language'])} />
        </Row>
      </Section>
      <StyleSection />
      {currentGroup().theme && <Hint id="groupThemeHint">{t('look.groupThemeHint')}</Hint>}
      <Section title={t('look.sectionTheme')}>
        <SegRow k="theme" wide options={[
          { value: 'auto', label: <><Icon name="monitor" />{t('look.themeAuto')}</> },
          { value: 'light', label: <><Icon name="sun" />{t('look.themeLight')}</> },
          { value: 'dark', label: <><Icon name="moon" />{t('look.themeDark')}</> },
        ]} />
      </Section>

      {/* a fixed mode only ever uses its own themes; Auto uses both */}
      {s.theme !== 'dark' && <ThemeSection kind="light" />}
      {s.theme !== 'light' && <ThemeSection kind="dark" />}

      <Section title={t('look.sectionBackground')}>
        <Row stack label={t('look.image')}>
          <DropZone id="bgPreview" class={cx('bg-preview', image && 'has-image')} style={{ backgroundImage: image ? cssUrl(image) : undefined }} onImage={setBgImage}>
            <DropHint />
          </DropZone>
          <TextInput placeholder={t('common.pasteImageUrl')} data-setting="bgImageUrl" value={s.bgImageUrl} onValue={(v) => setSetting('bgImageUrl', v)} />
          <div class="btn-row">
            <FileButton id="bgUpload" inputId="bgFile" accept="image/*" onFile={async (f) => setBgImage({ file: await readFile(f) })}>{t('common.upload')}</FileButton>
            <Button id="bgRemove" onClick={() => setBgImage({ url: '' })}>{t('common.remove')}</Button>
          </div>
        </Row>
        <SliderRow k="bgDim" label={t('look.dimImage')} min={0} max={0.8} step={0.05} format={percent} />
      </Section>
    </>
  );
}
