import { currentGroup, globalBgImage, setBgImage } from '../../actions.ts';
import type { Palette } from '../../format.ts';
import { readFile } from '../../image.ts';
import { type Kind, previewKind, setSetting, settings } from '../../state.ts';
import { Button } from '../../ui/Button.tsx';
import { DropHint, DropZone } from '../../ui/DropZone.tsx';
import { Hint, TextInput } from '../../ui/Field.tsx';
import { FileButton } from '../../ui/FileButton.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PaletteEditor } from '../../ui/PaletteEditor.tsx';
import { Row, Section } from '../../ui/List.tsx';
import { ThemePicks } from '../../ui/ThemePicks.tsx';
import { cssUrl, cx } from '../../ui/util.ts';
import { CUSTOM_KEY, PRESETS, THEME_KEY } from '../theme.ts';
import { SegRow, SliderRow } from './controls.tsx';
import './LookPane.css';

/** Preset themes of one kind plus "Custom" with its seven colors. Touching it previews that kind in Auto mode. */
function ThemeSection({ kind }: { kind: Kind }) {
  const s = settings.value;
  const current = s[THEME_KEY[kind]];
  const custom = s[CUSTOM_KEY[kind]];
  const all: [string, Palette][] = [...Object.entries(PRESETS[kind]), ['custom', custom]];
  return (
    <div id={kind + 'Section'}>
      <Section title={kind === 'light' ? 'Light theme' : 'Dark theme'}>
        <Row>
          <ThemePicks id={kind + 'Themes'} value={current}
            options={all.map(([id, palette]) => ({ id, palette, label: id[0].toUpperCase() + id.slice(1) }))}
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

export function LookPane() {
  const s = settings.value;
  const image = globalBgImage();
  return (
    <>
      {currentGroup().theme && <Hint id="groupThemeHint">This group has its own theme. Change it in Edit group.</Hint>}
      <Section title="Theme">
        <SegRow k="theme" wide options={[
          { value: 'auto', label: <><Icon name="monitor" />Auto</> },
          { value: 'light', label: <><Icon name="sun" />Light</> },
          { value: 'dark', label: <><Icon name="moon" />Dark</> },
        ]} />
      </Section>

      {/* a fixed mode only ever uses its own themes; Auto uses both */}
      {s.theme !== 'dark' && <ThemeSection kind="light" />}
      {s.theme !== 'light' && <ThemeSection kind="dark" />}

      <Section title="Background">
        <Row stack label="Image">
          <DropZone id="bgPreview" class={cx('bg-preview', image && 'has-image')} style={{ backgroundImage: image ? cssUrl(image) : undefined }} onImage={setBgImage}>
            <DropHint />
          </DropZone>
          <TextInput placeholder="Paste image URL" data-setting="bgImageUrl" value={s.bgImageUrl} onValue={(v) => setSetting('bgImageUrl', v)} />
          <div class="btn-row">
            <FileButton id="bgUpload" inputId="bgFile" accept="image/*" onFile={async (f) => setBgImage({ file: await readFile(f) })}>Upload</FileButton>
            <Button id="bgRemove" onClick={() => setBgImage({ url: '' })}>Remove</Button>
          </div>
        </Row>
        <SliderRow k="bgDim" label="Dim image" min={0} max={0.8} step={0.05} format={(v) => Math.round(v * 100) + '%'} />
      </Section>
    </>
  );
}
