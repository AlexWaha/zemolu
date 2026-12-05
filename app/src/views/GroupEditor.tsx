import { useEffect, useRef, useState } from 'preact/hooks';
import { deleteGroup, globalBgImage } from '../actions.ts';
import { type Group, type Palette, uid } from '../format.ts';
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
import { groupPalette, paletteOf, PRESETS } from './theme.ts';

const name = (id: string) => id[0].toUpperCase() + id.slice(1);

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
    { id: '', label: 'Default', palette: fallback },
    ...Object.entries(PRESETS.light).map(([id, p]) => ({ id: 'light:' + id, label: name(id), palette: p })),
    ...Object.entries(PRESETS.dark).map(([id, p]) => ({ id: 'dark:' + id, label: name(id), palette: p })),
    { id: 'custom', label: 'Custom', palette: palette || fallback },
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
        <ModalHead title={group ? 'Edit group' : 'Add group'} />
        <Field label="Name">
          <TextInput name="title" required maxLength={64} value={title} onValue={setTitle} autoFocus ref={nameInput} />
        </Field>
        <div class="field">Icon
          <div class="group-icon-row">
            <span id="groupIconPreview" class="group-icon-preview">{emoji}</span>
            <span class="hint">Shown before the group name</span>
            <span class="spacer" />
            <Button id="groupIconClear" small disabled={!emoji} onClick={() => setEmoji('')}>No icon</Button>
          </div>
          <EmojiPicker id="groupEmojiPicker" value={emoji} onPick={setEmoji} />
        </div>
        <div class="field">Theme
          <ThemePicks id="groupThemes" options={options} value={theme} onPick={pickTheme} />
          {theme === 'custom' && palette && <PaletteEditor id="groupCustom" value={palette} onValue={setPalette} />}
          <Hint>Default follows Settings. Any other theme is used for this group in light and dark mode alike.</Hint>
        </div>
        <div class="field">Background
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
          <TextInput name="bgImageUrl" placeholder="Paste image URL" value={bgUrl} onValue={setBgUrl} />
          <div class="btn-row">
            <FileButton id="groupBgUpload" accept="image/*" onFile={async (f) => setBgFile(await shrinkImage(await readFile(f), 2560))}>Upload</FileButton>
            <Button id="groupBgRemove" disabled={!shownBg} onClick={() => {
              setBgUrl('');
              setBgFile(null);
            }}>Remove</Button>
          </div>
          <Hint>{globalBgImage() ? 'Without its own image the group uses the background from Settings.' : 'Without an image the group shows its theme colors.'}</Hint>
        </div>
        <Actions start={group && board.value.groups.length > 1 && (
          <Button id="groupDelete" variant="danger" onClick={() => { onClose(); deleteGroup(group); }}>Delete</Button>
        )}>
          <Button data-close>Cancel</Button>
          <Button type="submit" variant="primary">Save</Button>
        </Actions>
      </form>
    </Modal>
  );
}
