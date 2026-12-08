import { useEffect, useRef, useState } from 'preact/hooks';
import { deleteGroup, globalBgImage } from '../actions.ts';
import { type Group, type Palette, uid } from '../format.ts';
import { t } from '../i18n/index.ts';
import { readFile, shrinkImage } from '../image.ts';
import { board, groupBgs, groupPreview, setGroupBg, settings, systemDark, update } from '../state.ts';
import { Button } from '../ui/Button.tsx';
import { DropHint, DropZone } from '../ui/DropZone.tsx';
import { EmojiPicker } from '../ui/EmojiPicker.tsx';
import { Field, Hint, TextInput } from '../ui/Field.tsx';
import { FileButton } from '../ui/FileButton.tsx';
import { Actions, Modal, ModalHead } from '../ui/Modal.tsx';
import { PaletteEditor } from '../ui/PaletteEditor.tsx';
import { type ThemeOption, ThemePicks } from '../ui/ThemePicks.tsx';
import { cssUrl, cx } from '../ui/util.ts';
import './GroupEditor.css';
import { groupPalette, paletteOf, PRESETS, themeLabel } from './theme.ts';

/** Add or edit a group: name (up to 64 characters), an optional emoji, its own theme and background. */
export function GroupEditor({ group, onClose }: { group: Group | null; onClose: () => void }) {
  const [title, setTitle] = useState(group?.title || '');
  const [emoji, setEmoji] = useState(group?.emoji || '');
  const [theme, setTheme] = useState(group?.theme || '');
  const [palette, setPalette] = useState<Palette | undefined>(group?.palette);
  const [bgUrl, setBgUrl] = useState(group?.bgImageUrl || '');
  /** uploaded image: undefined = unchanged, null = removed */
  const [bgFile, setBgFile] = useState<string | null>();
  const nameInput = useRef<HTMLInputElement>(null);
  // after the dialog has opened and focused the field (Preact 11 passes `ref` through to the input)
  useEffect(() => nameInput.current!.select(), []);

  // the page shows the theme being picked; back to normal when the editor closes
  const draft: Group = { id: group?.id || '', title, theme: theme || undefined, palette };
  useEffect(() => void (groupPreview.value = draft), [theme, palette]);
  useEffect(() => () => void (groupPreview.value = null), []);

  const s = settings.value;
  const fallback = paletteOf(s, s.theme === 'dark' || (s.theme === 'auto' && systemDark.value) ? 'dark' : 'light');
  const options: ThemeOption[] = [
    { id: '', label: t('theme.default'), palette: fallback },
    ...Object.entries(PRESETS.light).map(([id, p]) => ({ id: 'light:' + id, label: themeLabel(id), palette: p })),
    ...Object.entries(PRESETS.dark).map(([id, p]) => ({ id: 'dark:' + id, label: themeLabel(id), palette: p })),
    { id: 'custom', label: themeLabel('custom'), palette: palette || fallback },
  ];
  const pickTheme = (id: string) => {
    // a custom theme starts from what is on screen
    if (id === 'custom' && !palette) setPalette({ ...(groupPalette(draft) || fallback) });
    setTheme(id);
  };

  const ownBg = bgFile === undefined ? group && groupBgs.value[group.id] : bgFile;
  const shownBg = ownBg || bgUrl.trim();

  const save = (e: Event) => {
    e.preventDefault();
    const fields = {
      title: title.trim(),
      emoji: emoji || undefined,
      theme: theme || undefined,
      palette: theme === 'custom' ? palette : undefined,
      bgImageUrl: bgUrl.trim() || undefined,
    };
    const id = group?.id || uid();
    onClose();
    if (bgFile !== undefined) setGroupBg(id, bgFile);
    update((s) => {
      if (group) Object.assign(s.groups.find((g) => g.id === id)!, fields);
      else {
        s.groups.push({ id, ...fields });
        s.settings.lastGroup = id;
      }
    });
  };

  return (
    <Modal id="groupEditor" onClose={onClose}>
      <form id="groupForm" method="dialog" onSubmit={save}>
        <ModalHead title={group ? t('groupEditor.editTitle') : t('groupEditor.addTitle')} />
        <Field label={t('groupEditor.name')}>
          <TextInput name="title" required maxLength={64} value={title} onValue={setTitle} autoFocus ref={nameInput} />
        </Field>
        <div class="field">{t('groupEditor.icon')}
          <div class="group-icon-row">
            <span id="groupIconPreview" class="group-icon-preview">{emoji}</span>
            <span class="hint">{t('groupEditor.iconHint')}</span>
            <span class="spacer" />
            <Button id="groupIconClear" small disabled={!emoji} onClick={() => setEmoji('')}>{t('groupEditor.noIcon')}</Button>
          </div>
          <EmojiPicker id="groupEmojiPicker" value={emoji} onPick={setEmoji} />
        </div>
        <div class="field">{t('groupEditor.theme')}
          <ThemePicks id="groupThemes" options={options} value={theme} onPick={pickTheme} />
          {theme === 'custom' && palette && <PaletteEditor id="groupCustom" value={palette} onValue={setPalette} />}
          <Hint>{t('groupEditor.themeHint')}</Hint>
        </div>
        <div class="field">{t('groupEditor.background')}
          <DropZone id="groupBgPreview" class={cx('bg-preview', shownBg && 'has-image')}
            style={{ backgroundImage: shownBg ? cssUrl(shownBg) : undefined }}
            onImage={async ({ file, url }) => {
              if (file) setBgFile(await shrinkImage(file, 2560));
              else if (url) {
                setBgUrl(url);
                setBgFile(null);
              }
            }}>
            <DropHint />
          </DropZone>
          <TextInput name="bgImageUrl" placeholder={t('common.pasteImageUrl')} value={bgUrl} onValue={setBgUrl} />
          <div class="btn-row">
            <FileButton id="groupBgUpload" accept="image/*" onFile={async (f) => setBgFile(await shrinkImage(await readFile(f), 2560))}>{t('common.upload')}</FileButton>
            <Button id="groupBgRemove" disabled={!shownBg} onClick={() => {
              setBgUrl('');
              setBgFile(null);
            }}>{t('common.remove')}</Button>
          </div>
          <Hint>{globalBgImage() ? t('groupEditor.bgHintGlobal') : t('groupEditor.bgHintTheme')}</Hint>
        </div>
        <Actions start={group && board.value.groups.length > 1 && (
          <Button id="groupDelete" variant="danger" onClick={() => { onClose(); deleteGroup(group); }}>{t('common.delete')}</Button>
        )}>
          <Button data-close>{t('common.cancel')}</Button>
          <Button type="submit" variant="primary">{t('common.save')}</Button>
        </Actions>
      </form>
    </Modal>
  );
}
