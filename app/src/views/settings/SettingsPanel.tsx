import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadCloudList, resetSettings } from '../../actions.ts';
import { backupMeta, previewKind, settingsOpen } from '../../state.ts';
import { Button, GhostButton } from '../../ui/Button.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { cx } from '../../ui/util.ts';
import { BackupPane } from './BackupPane.tsx';
import { LayoutPane } from './LayoutPane.tsx';
import { LookPane } from './LookPane.tsx';
import './SettingsPanel.css';
import { TilesPane } from './TilesPane.tsx';

const TABS: { id: string; label: string; icon: IconName; Pane: () => JSX.Element }[] = [
  { id: 'layout', label: 'Layout', icon: 'layout', Pane: LayoutPane },
  { id: 'tiles', label: 'Tiles', icon: 'tiles', Pane: TilesPane },
  { id: 'look', label: 'Look', icon: 'look', Pane: LookPane },
  { id: 'backup', label: 'Backup', icon: 'backup', Pane: BackupPane },
];

/** Shows the BETA badge next to the name. Set to false for the 1.0 release. */
const BETA = true;

export const closeSettings = () => {
  settingsOpen.value = false;
  previewKind.value = null;
};

/** Side panel with all settings. Every change is saved right away. */
export function SettingsPanel() {
  const open = settingsOpen.value;
  const [tab, setTab] = useState('layout');
  const { Pane } = TABS.find((t) => t.id === tab)!;

  useEffect(() => {
    if (open && backupMeta.value.driveConnected && !backupMeta.value.needsAuth) loadCloudList();
  }, [open]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && closeSettings();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);

  return (
    <>
      <div id="scrim" class={cx('scrim', open && 'open')} onClick={closeSettings} />
      <aside id="settings" class={cx('panel', open && 'open')} aria-hidden={!open}>
        <div class="panel-head">
          <img class="logo" src="/logo.svg" alt="" />
          <h2>Settings</h2>
          <span class="spacer" />
          <GhostButton id="closeSettings" icon="close" title="Close" onClick={closeSettings} />
        </div>

        <div class="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} class={cx('tab', t.id === tab && 'active')} data-tab={t.id} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} />{t.label}
            </button>
          ))}
        </div>

        <div class="panel-body">
          <section key={tab} class="pane active" data-pane={tab}><Pane /></section>
        </div>

        <footer class="panel-foot">
          <img class="logo" src="/logo.svg" alt="" />
          <div class="about">
            <b>Zemolu {BETA && <span id="betaBadge" class="beta">Beta</span>} <span id="appVersion">{chrome.runtime.getManifest().version}</span></b>
            <small>Your sites, in orbit. By <a href="https://zemolu.alexwaha.com" target="_blank" rel="noopener">Alex Vakhovski</a></small>
          </div>
          <Button id="resetSettings" small onClick={resetSettings}>Reset settings</Button>
          <a id="kofiLink" class="btn kofi" href="https://ko-fi.com/alexwaha" target="_blank" rel="noopener">
            <Icon name="cup" />Support on Ko-fi
          </a>
        </footer>
      </aside>
    </>
  );
}
