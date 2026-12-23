// Living UI bible for `npm run dev`: http://localhost:5179/ui.html. Every ui/ component in its states,
// in the theme picked in the dev board's settings. Not part of the extension build.
import './chrome-mock.ts';
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { type Style, STYLES } from '../format.ts';
import { followPageKeys } from '../pageKeys.ts';
import { loadAll, setSetting, settings } from '../state.ts';
import '../styles/base.css';
import { Button, GhostButton, IconButton } from '../ui/Button.tsx';
import { confirm, ConfirmHost } from '../ui/Confirm.tsx';
import { ColorWell, Slider, Switch } from '../ui/Controls.tsx';
import { DropHint, DropZone } from '../ui/DropZone.tsx';
import { EmojiPicker } from '../ui/EmojiPicker.tsx';
import { Field, Hint, Select, TextInput } from '../ui/Field.tsx';
import { FileButton } from '../ui/FileButton.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Row, Section } from '../ui/List.tsx';
import { MenuHost, showMenu } from '../ui/Menu.tsx';
import { Actions, Modal, ModalHead } from '../ui/Modal.tsx';
import { PaletteEditor } from '../ui/PaletteEditor.tsx';
import { Seg } from '../ui/Seg.tsx';
import { StylePicks } from '../ui/StylePicks.tsx';
import { ThemePicks } from '../ui/ThemePicks.tsx';
import { toast } from '../ui/toast.ts';
import { applyTheme, PRESETS } from '../views/theme.ts';
import './ui-bible.css';

const ICONS: IconName[] = ['plus', 'close', 'image', 'cloud', 'sync', 'gear', 'layout', 'tiles', 'look', 'backup', 'monitor', 'sun', 'moon', 'menu', 'cup'];
const TOKENS = ['--bg-color', '--surface', '--surface-2', '--text', '--muted', '--accent', '--accent-soft', '--accent-2', '--nav-bg', '--nav-text', '--nav-active', '--danger', '--warn', '--line-strong'];

function Bible() {
  const [seg, setSeg] = useState('b');
  const [on, setOn] = useState(true);
  const [num, setNum] = useState(40);
  const [color, setColor] = useState('#287487');
  const [text, setText] = useState('');
  const [pick, setPick] = useState('home');
  const [emoji, setEmoji] = useState('🚀');
  const [modal, setModal] = useState(false);
  const [dropped, setDropped] = useState('');
  const [theme, setTheme] = useState('sand');
  const [palette, setPalette] = useState(PRESETS.light.sand);
  const [style, setStyle] = useState<Style>('classic');

  return (
    <main class="bible">
      <header>
        <h1>Zemolu UI bible</h1>
        <Seg value={settings.value.theme} onValue={(v) => setSetting('theme', v)} options={[
          { value: 'auto', label: <><Icon name="monitor" />Auto</> },
          { value: 'light', label: <><Icon name="sun" />Light</> },
          { value: 'dark', label: <><Icon name="moon" />Dark</> },
        ]} />
      </header>
      <p class="hint">Rules and the component table: docs/ui-bible.md. Theme presets: open the board (/newtab.html), Settings, Look.</p>

      <h2>Tokens</h2>
      <div class="tokens">
        {TOKENS.map((t) => <div key={t}><i style={{ backgroundColor: `var(${t})` }} /><code>{t}</code></div>)}
      </div>

      <h2>Buttons</h2>
      <div class="line">
        <Button>Default</Button>
        <Button variant="primary">Primary</Button>
        <Button variant="danger">Delete</Button>
        <Button small>Small</Button>
        <Button disabled>Disabled</Button>
        <IconButton icon="plus" title="Icon button" />
        <IconButton icon="gear" title="Icon button" />
        <GhostButton icon="close" title="Ghost button" />
        <FileButton accept="image/*" onFile={(f) => toast('Picked ' + f.name)}>File button</FileButton>
      </div>

      <h2>Icons</h2>
      <div class="line">{ICONS.map((n) => <span key={n} class="icon-cell" title={n}><Icon name={n} /><small>{n}</small></span>)}</div>

      <h2>Fields</h2>
      <div class="cols">
        <div>
          <Field label="Text input"><TextInput placeholder="Placeholder" value={text} onValue={setText} /></Field>
          <Field label="Select"><Select value={pick} onValue={setPick} options={[
            { value: 'home', label: 'Home' }, { value: 'work', label: 'Work' }, { value: 'news', label: '📰 News' },
          ]} /></Field>
          <Hint>Hint: a short grey explanation.</Hint>
        </div>
        <div>
          <Field label="Seg"><Seg value={seg} onValue={setSeg} options={[{ value: 'a', label: 'One' }, { value: 'b', label: 'Two' }, { value: 'c', label: 'Three' }]} /></Field>
          <Field label="Seg wide with icons"><Seg wide value={seg} onValue={setSeg} options={[
            { value: 'a', label: <><Icon name="sun" />Light</> }, { value: 'b', label: <><Icon name="moon" />Dark</> },
          ]} /></Field>
        </div>
      </div>

      <h2>Settings rows</h2>
      <div class="narrow">
        <Section title="Section title">
          <Row tag="label" label="Switch row" hint="The whole row toggles"><Switch checked={on} onValue={setOn} /></Row>
          <Row slider label="Slider row"><Slider value={num} min={0} max={100} format={(v) => v + '%'} onValue={setNum} /></Row>
          <Row tag="label" label="Color"><ColorWell value={color} onValue={setColor} /></Row>
          <Row stack label="Stacked row"><Seg value={seg} onValue={setSeg} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }, { value: 'c', label: 'C' }]} /></Row>
        </Section>
      </div>

      <h2>Themes</h2>
      <div class="narrow">
        <ThemePicks value={theme} onPick={setTheme}
          options={Object.entries(PRESETS.light).map(([id, p]) => ({ id, label: id, palette: p }))} />
        <PaletteEditor value={palette} onValue={setPalette} />
      </div>

      <h2>Board styles</h2>
      <div class="narrow">
        <StylePicks value={style} onPick={setStyle} options={STYLES.map((id) => ({ id, label: id }))} />
      </div>

      <h2>Drop zone</h2>
      <DropZone class="bg-like" onImage={(img) => setDropped(img.url || 'file')}>{dropped ? 'Dropped: ' + dropped.slice(0, 40) : <DropHint />}</DropZone>

      <h2>Emoji picker</h2>
      <div class="narrow"><EmojiPicker value={emoji} onPick={setEmoji} /></div>

      <h2>Overlays</h2>
      <div class="line">
        <Button onClick={() => setModal(true)}>Modal</Button>
        <Button onClick={async () => toast((await confirm('Delete "Example"?', 'Delete')) ? 'Confirmed' : 'Cancelled')}>Confirm</Button>
        <Button onClick={() => toast('Backup saved to Google Drive')}>Toast</Button>
        <Button onContextMenu={(e) => showMenu(e, [['Open in new tab', () => {}], ['Edit', () => {}], ['Delete', () => {}, 'danger']])}>Right click me</Button>
      </div>
      {modal && (
        <Modal onClose={() => setModal(false)}>
          <form method="dialog">
            <ModalHead title="Dialog title" />
            <Field label="Field"><TextInput placeholder="Inside a dialog" /></Field>
            <Actions start={<Button variant="danger">Delete</Button>}>
              <Button data-close>Cancel</Button>
              <Button type="submit" variant="primary">Save</Button>
            </Actions>
          </form>
        </Modal>
      )}
      <ConfirmHost />
      <MenuHost />
    </main>
  );
}

await loadAll();
applyTheme();
followPageKeys();
render(<Bible />, document.body);
